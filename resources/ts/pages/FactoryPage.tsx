import React, { useEffect, useMemo, useRef, useState } from 'react';
import '../../css/factory.css';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  Cpu,
  Eye,
  FileCheck2,
  Gauge,
  HeartHandshake,
  Leaf,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Target,
  ZoomIn,
} from 'lucide-react';
import { ImageLightbox, type LightboxImageItem } from '../components/ImageLightbox';
import { resolveAssetUrl } from '../utils/format';

/* ==========================================================================
   DỮ LIỆU TRANG
   - Chỉ sử dụng thông tin đã công bố (dtvietnam.com, sieuthidt.com) và ảnh thực tế.
   - Các số liệu chưa có nguồn chính thức để `value: null` → hiển thị placeholder,
     chỉ cần điền giá trị vào FACTORY_STATS khi doanh nghiệp cung cấp.
   ========================================================================== */

const img = (name: string) => `/images/factory/${name}.webp`;

interface FactoryStat {
  label: string;
  value: string | null;
  unit: string;
}

// TODO(DT FOOD): cập nhật số liệu chính thức theo hồ sơ năng lực của nhà máy.
const FACTORY_STATS: FactoryStat[] = [
  { label: 'Tổng diện tích nhà máy', value: null, unit: 'm²' },
  { label: 'Diện tích khu vực sản xuất', value: null, unit: 'm²' },
  { label: 'Công suất sản xuất', value: null, unit: 'sản phẩm / năm' },
  { label: 'Số lượng dây chuyền', value: null, unit: 'dây chuyền' },
  { label: 'Số lượng nhân sự', value: null, unit: 'người' },
];

const MILESTONES = [
  {
    year: '2010',
    text: 'DT GROUP được hình thành tại Khánh Hòa, bắt đầu nghiên cứu và phát triển các sản phẩm từ đặc sản biển miền Trung.',
  },
  {
    year: '2018',
    text: 'Thành lập Công ty Cổ phần DT FOOD (MSDN 4201794039, cấp ngày 23/05/2018), chuyên sản xuất và phân phối thực phẩm dinh dưỡng.',
  },
  {
    year: 'Hiện nay',
    text: 'Nhà máy tại KCN Đắc Lộc sản xuất các dòng yến sào DTNest, KhaNest, phân phối qua hệ thống đại lý, siêu thị và hướng tới xuất khẩu.',
  },
];

// TODO(DT FOOD): thay bằng nội dung Tầm nhìn / Sứ mệnh / Giá trị cốt lõi chính thức nếu có.
const CORE_VALUES = [
  {
    icon: Eye,
    title: 'Tầm nhìn',
    text: 'Đưa đặc sản yến sào Khánh Hòa trở thành sản phẩm dinh dưỡng được tin dùng trong nước và vươn ra thị trường quốc tế.',
  },
  {
    icon: Target,
    title: 'Sứ mệnh',
    text: 'Mang đến sản phẩm an toàn, giữ trọn giá trị tự nhiên của nguyên liệu, với quy trình sản xuất minh bạch đến người tiêu dùng.',
  },
  {
    icon: HeartHandshake,
    title: 'Giá trị cốt lõi',
    text: 'Chất lượng — Minh bạch — Trách nhiệm với khách hàng, đối tác và vùng nguyên liệu địa phương.',
  },
];

interface Facility {
  id: string;
  title: string;
  desc: string;
  points: string[];
  photo: { src: string; alt: string };
}

const FACILITIES: Facility[] = [
  {
    id: 'infrastructure',
    title: 'Hạ tầng & khuôn viên',
    desc: 'Nhà máy đặt tại KCN Đắc Lộc, xã Vĩnh Phương, TP. Nha Trang — khu công nghiệp tập trung với hạ tầng giao thông thuận lợi.',
    points: [
      'Khuôn viên phân khu rõ ràng giữa khu điều hành, khu sản xuất và khu đón tiếp.',
      'Thuận tiện cho hoạt động giao nhận nguyên liệu và vận chuyển thành phẩm.',
    ],
    photo: { src: img('campus-2'), alt: 'Khuôn viên nội khu Nhà máy Yến sào DT FOOD' },
  },
  {
    id: 'equipment',
    title: 'Hệ thống máy móc & thiết bị',
    desc: 'Khu vực sản xuất được trang bị hệ thống máy móc, bồn chứa và thiết bị chế biến chuyên dụng cho ngành thực phẩm.',
    points: [
      'Thiết bị bằng vật liệu phù hợp tiêu chuẩn vệ sinh thực phẩm.',
      'Thông số vận hành được theo dõi trong suốt quá trình sản xuất.',
    ],
    photo: { src: img('prod-2'), alt: 'Hệ thống máy móc chế biến tại phân xưởng sản xuất' },
  },
  {
    id: 'lines',
    title: 'Dây chuyền sản xuất',
    desc: 'Dây chuyền chiết rót, đóng nắp và xử lý nhiệt cho các dòng yến chưng sẵn, bố trí theo luồng từ nguyên liệu đến thành phẩm.',
    points: [
      'Các công đoạn được sắp xếp liên tục, hạn chế quay đầu sản phẩm.',
      'Kiểm tra bán thành phẩm ngay trên dây chuyền.',
    ],
    photo: { src: img('prod-1'), alt: 'Dây chuyền sản xuất nước yến tại nhà máy' },
  },
  {
    id: 'warehouse',
    title: 'Khu lưu trữ & kho vận',
    desc: 'Kho thành phẩm sắp xếp trên hệ thống kệ, phân khu theo dòng sản phẩm để thuận tiện quản lý và xuất hàng.',
    points: [
      'Tách biệt khu nguyên liệu, bao bì và thành phẩm.',
      'Sẵn sàng cung ứng cho đại lý, siêu thị và đơn hàng xuất khẩu.',
    ],
    photo: { src: img('warehouse-1'), alt: 'Kho lưu trữ thành phẩm của nhà máy' },
  },
];

const PROCESS_STEPS = [
  {
    title: 'Tiếp nhận nguyên liệu',
    text: 'Nguyên liệu tổ yến và vật tư được tiếp nhận, ghi nhận theo từng lô trước khi đưa vào khu sơ chế.',
    photo: { src: img('warehouse-2'), alt: 'Khu vực tiếp nhận và tập kết hàng hóa' },
  },
  {
    title: 'Kiểm tra chất lượng đầu vào',
    text: 'Mẫu nguyên liệu được kiểm tra tại phòng R&D để đánh giá chất lượng trước khi sản xuất.',
    photo: { src: img('rd-1'), alt: 'Kiểm tra mẫu nguyên liệu tại phòng R&D' },
  },
  {
    title: 'Sản xuất & chế biến',
    text: 'Tổ yến được làm sạch lông thủ công, sau đó chế biến, chiết rót và đóng nắp trên dây chuyền.',
    photo: { src: img('feather-2'), alt: 'Công đoạn làm sạch lông yến thủ công' },
  },
  {
    title: 'Kiểm định chất lượng',
    text: 'Bán thành phẩm và thành phẩm được kiểm tra theo tiêu chuẩn nội bộ trước khi chuyển sang đóng gói.',
    photo: { src: img('prod-6'), alt: 'Kiểm tra chất lượng sản phẩm trên dây chuyền' },
  },
  {
    title: 'Đóng gói & hoàn thiện',
    text: 'Sản phẩm được dán nhãn, in thông tin lô và đóng vào hũ lẻ, lốc hoặc hộp quà theo quy cách.',
    photo: { src: img('pack-2'), alt: 'Công đoạn đóng gói hộp quà yến sào' },
  },
  {
    title: 'Lưu kho & vận chuyển',
    text: 'Thành phẩm nhập kho, sắp xếp theo lô và xuất hàng đến hệ thống phân phối trên toàn quốc.',
    photo: { src: img('warehouse-1'), alt: 'Kho thành phẩm chuẩn bị xuất hàng' },
  },
];

const QUALITY_GROUPS = [
  {
    icon: Cpu,
    title: 'Công nghệ sản xuất',
    items: [
      'Làm sạch tổ yến thủ công tại khu vực sơ chế riêng biệt.',
      'Chiết rót, đóng nắp và xử lý nhiệt trên dây chuyền máy móc.',
      'Nghiên cứu, hoàn thiện công thức sản phẩm tại phòng R&D.',
    ],
  },
  {
    icon: Gauge,
    title: 'Hệ thống kiểm soát chất lượng',
    items: [
      'Kiểm tra nguyên liệu đầu vào theo từng lô.',
      'Giám sát chất lượng trong quá trình sản xuất.',
      'Kiểm tra thành phẩm trước khi nhập kho và xuất hàng.',
    ],
  },
  {
    icon: FileCheck2,
    title: 'Tiêu chuẩn vận hành',
    items: [
      'Phân khu sản xuất theo yêu cầu vệ sinh an toàn thực phẩm.',
      'Nhân sự sử dụng trang phục bảo hộ tại khu vực sản xuất.',
      'Thông tin lô, ngày sản xuất và hạn sử dụng thể hiện trên bao bì.',
    ],
  },
];

// Chứng nhận theo thông tin công bố tại dtvietnam.com
const CERTIFICATIONS = ['HACCP', 'ISO', 'FDA (Hoa Kỳ)'];

type GalleryCategory = 'overview' | 'production' | 'machinery' | 'warehouse' | 'people';

const GALLERY_FILTERS: { key: 'all' | GalleryCategory; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'overview', label: 'Toàn cảnh' },
  { key: 'production', label: 'Khu vực sản xuất' },
  { key: 'machinery', label: 'Dây chuyền máy móc' },
  { key: 'warehouse', label: 'Kho hàng' },
  { key: 'people', label: 'Con người' },
];

interface GalleryPhoto {
  src: string;
  alt: string;
  cat: GalleryCategory;
}

const GALLERY: GalleryPhoto[] = [
  { src: img('factory-overview'), alt: 'Toàn cảnh nhà máy tại KCN Đắc Lộc', cat: 'overview' },
  { src: img('gate-hero'), alt: 'Cổng chính nhà máy', cat: 'overview' },
  { src: img('campus-1'), alt: 'Khuôn viên nhà máy', cat: 'overview' },
  { src: img('campus-2'), alt: 'Khuôn viên nội khu', cat: 'overview' },
  { src: img('campus-3'), alt: 'Hạ tầng nội bộ nhà máy', cat: 'overview' },
  { src: img('feather-1'), alt: 'Khu vực sơ chế tổ yến', cat: 'production' },
  { src: img('feather-2'), alt: 'Làm sạch lông yến thủ công', cat: 'production' },
  { src: img('feather-3'), alt: 'Bàn thao tác khu sơ chế', cat: 'production' },
  { src: img('feather-4'), alt: 'Kiểm tra tổ yến sau sơ chế', cat: 'production' },
  { src: img('feather-5'), alt: 'Tổ yến sau khi làm sạch', cat: 'production' },
  { src: img('rd-1'), alt: 'Phòng R&D', cat: 'production' },
  { src: img('rd-2'), alt: 'Nghiên cứu sản phẩm tại phòng R&D', cat: 'production' },
  { src: img('rd-3'), alt: 'Thiết bị phòng R&D', cat: 'production' },
  { src: img('pack-1'), alt: 'Khu vực đóng gói', cat: 'production' },
  { src: img('pack-2'), alt: 'Đóng gói hộp quà', cat: 'production' },
  { src: img('pack-3'), alt: 'Đóng thùng thành phẩm', cat: 'production' },
  { src: img('prod-1'), alt: 'Dây chuyền sản xuất', cat: 'machinery' },
  { src: img('prod-2'), alt: 'Máy móc chế biến', cat: 'machinery' },
  { src: img('prod-3'), alt: 'Vận hành thiết bị sản xuất', cat: 'machinery' },
  { src: img('prod-4'), alt: 'Băng tải trên dây chuyền', cat: 'machinery' },
  { src: img('prod-5'), alt: 'Thiết bị tại phân xưởng', cat: 'machinery' },
  { src: img('prod-6'), alt: 'Kiểm tra trên dây chuyền', cat: 'machinery' },
  { src: img('prod-7'), alt: 'Khu vực xử lý nhiệt', cat: 'machinery' },
  { src: img('prod-8'), alt: 'Tổng thể phân xưởng máy móc', cat: 'machinery' },
  { src: img('warehouse-1'), alt: 'Kho thành phẩm', cat: 'warehouse' },
  { src: img('warehouse-2'), alt: 'Khu tập kết hàng hóa', cat: 'warehouse' },
  { src: img('visitor-1'), alt: 'Đón tiếp đoàn khách tham quan nhà máy', cat: 'people' },
  { src: img('visitor-2'), alt: 'Giới thiệu quy trình cho đoàn khách', cat: 'people' },
  { src: img('visitor-3'), alt: 'Khách tham quan khu trưng bày sản phẩm', cat: 'people' },
  { src: img('visitor-4'), alt: 'Đối tác tham quan nhà máy', cat: 'people' },
  { src: img('visitor-5'), alt: 'Giao lưu cùng đoàn khách', cat: 'people' },
  { src: img('visitor-6'), alt: 'Khách hàng trải nghiệm tại nhà máy', cat: 'people' },
  { src: img('visitor-7'), alt: 'Ảnh lưu niệm tại khuôn viên nhà máy', cat: 'people' },
  { src: img('visitor-8'), alt: 'Gặp gỡ đối tác phân phối', cat: 'people' },
];

const QUALITY_MOSAIC = [
  { src: img('rd-2'), alt: 'Nghiên cứu và kiểm nghiệm tại phòng R&D' },
  { src: img('rd-3'), alt: 'Thiết bị tại phòng R&D' },
  { src: img('prod-3'), alt: 'Giám sát vận hành thiết bị sản xuất' },
];

/* ==========================================================================
   COMPONENT
   ========================================================================== */

interface LightboxState {
  open: boolean;
  images: LightboxImageItem[];
  index: number;
  title: string;
}

const toLightbox = (list: { src: string; alt: string }[]): LightboxImageItem[] =>
  list.map((p) => ({ src: resolveAssetUrl(p.src), alt: p.alt }));

export const FactoryPage: React.FC = () => {
  const pageRef = useRef<HTMLElement | null>(null);
  const processRef = useRef<HTMLElement | null>(null);
  const galleryRef = useRef<HTMLElement | null>(null);

  const [activeFacility, setActiveFacility] = useState(0);
  const [galleryFilter, setGalleryFilter] = useState<'all' | GalleryCategory>('all');
  const [lightbox, setLightbox] = useState<LightboxState>({
    open: false,
    images: [],
    index: 0,
    title: '',
  });

  // Scroll reveal nhẹ — tự tắt khi người dùng bật reduced motion
  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const filteredGallery = useMemo(
    () => (galleryFilter === 'all' ? GALLERY : GALLERY.filter((p) => p.cat === galleryFilter)),
    [galleryFilter]
  );

  const galleryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: GALLERY.length };
    GALLERY.forEach((p) => {
      counts[p.cat] = (counts[p.cat] ?? 0) + 1;
    });
    return counts;
  }, []);

  const openLightbox = (images: LightboxImageItem[], index: number, title: string) =>
    setLightbox({ open: true, images, index, title });

  const scrollTo = (ref: React.RefObject<HTMLElement | null>) =>
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const currentFacility = FACILITIES[activeFacility];
  const galleryTitle =
    GALLERY_FILTERS.find((f) => f.key === galleryFilter)?.label ?? 'Thư viện ảnh';

  return (
    <article ref={pageRef} className="fac-page" aria-labelledby="fac-title">
      <div className="fac-topbar">
        <nav className="breadcrumb" aria-label="Đường dẫn">
          <Link to="/">Trang chủ</Link>
          <span aria-hidden="true">/</span>
          <Link to="/gioi-thieu">Giới thiệu</Link>
          <span aria-hidden="true">/</span>
          <strong aria-current="page">Nhà máy Yến sào</strong>
        </nav>
        <span className="fac-doc-tag">
          <span className="fac-doc-dot" aria-hidden="true" />
          KCN Đắc Lộc · Nha Trang · Khánh Hòa
        </span>
      </div>

      {/* SECTION 1 — FACTORY INTRODUCTION */}
      <header className="fac-hero">
        <figure className="fac-hero-media">
          <img
            src={resolveAssetUrl(img('factory-overview'))}
            alt="Toàn cảnh Nhà máy Yến sào DT FOOD tại KCN Đắc Lộc, Nha Trang"
            fetchPriority="high"
            decoding="async"
          />
        </figure>

        <div className="fac-hero-panel">
          <span className="fac-eyebrow">Nhà máy sản xuất · DT FOOD</span>
          <h1 id="fac-title" className="fac-hero-title">
            Nhà máy Yến sào <em>DT FOOD</em> tại Nha Trang
          </h1>
          <p className="fac-hero-desc">
            Thuộc hệ sinh thái DT GROUP, nhà máy chuyên sản xuất các dòng yến sào chưng sẵn{' '}
            <strong>DTNest</strong> và <strong>KhaNest</strong> từ nguồn nguyên liệu Khánh Hòa — với
            quy trình khép kín từ tiếp nhận nguyên liệu đến lưu kho và phân phối.
          </p>
          <div className="fac-hero-actions">
            <button type="button" className="fac-btn-gold" onClick={() => scrollTo(processRef)}>
              Quy trình sản xuất <ArrowRight size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="fac-btn-ghost-light"
              onClick={() => scrollTo(galleryRef)}
            >
              Xem thư viện ảnh
            </button>
          </div>
          <ul className="fac-hero-facts">
            <li>
              <span>Hình thành</span>
              <strong>DT GROUP · 2010</strong>
            </li>
            <li>
              <span>Địa điểm</span>
              <strong>KCN Đắc Lộc</strong>
            </li>
            <li>
              <span>Chứng nhận</span>
              <strong>HACCP · ISO · FDA</strong>
            </li>
          </ul>
        </div>
      </header>

      {/* SECTION 2 — ABOUT OUR FACTORY */}
      <section className="fac-about" aria-labelledby="fac-about-title">
        <figure className="fac-about-media" data-reveal>
          <div className="fac-about-main">
            <img
              src={resolveAssetUrl(img('campus-1'))}
              alt="Khuôn viên Nhà máy Yến sào DT FOOD"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="fac-about-sub">
            <img
              src={resolveAssetUrl(img('gate-hero'))}
              alt="Cổng chính nhà máy với nhận diện thương hiệu"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="fac-about-since" aria-hidden="true">
            <strong>2010</strong>
            <span>Khởi nguồn DT GROUP</span>
          </div>
        </figure>

        <div className="fac-about-body" data-reveal>
          <div className="fac-head">
            <span className="fac-kicker">Về nhà máy</span>
            <h2 id="fac-about-title" className="fac-h2">
              Hành trình phát triển từ đặc sản Khánh Hòa
            </h2>
            <p className="fac-lead">
              Công ty Cổ phần DT FOOD nghiên cứu, sản xuất và phân phối các dòng thực phẩm dinh
              dưỡng từ nguyên liệu thiên nhiên Việt Nam. Nhà máy tại Nha Trang là nơi sản xuất các
              sản phẩm yến sào của doanh nghiệp, định hướng phục vụ thị trường trong nước và xuất
              khẩu.
            </p>
          </div>

          <ol className="fac-milestones" aria-label="Các mốc phát triển">
            {MILESTONES.map((m) => (
              <li key={m.year}>
                <span className="fac-milestone-year">{m.year}</span>
                <span className="fac-milestone-text">{m.text}</span>
              </li>
            ))}
          </ol>

          <div className="fac-values">
            {CORE_VALUES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="fac-value">
                <span className="fac-value-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3 — FACTORY OVERVIEW */}
      <section className="fac-overview" aria-labelledby="fac-overview-title" data-reveal>
        <div className="fac-head">
          <span className="fac-kicker">Tổng quan nhà máy</span>
          <h2 id="fac-overview-title" className="fac-h2">
            Năng lực sản xuất
          </h2>
          <p className="fac-lead">
            Các chỉ số quy mô chính của nhà máy. Số liệu đang được tổng hợp và sẽ cập nhật theo hồ
            sơ năng lực chính thức của doanh nghiệp.
          </p>
        </div>

        <dl className="fac-stats">
          {FACTORY_STATS.map((s) => (
            <div key={s.label} className="fac-stat">
              <dt>{s.label}</dt>
              <dd>
                {s.value ? (
                  <>
                    <span className="fac-stat-value">{s.value}</span>
                    <span className="fac-stat-unit">{s.unit}</span>
                  </>
                ) : (
                  <span className="fac-stat-value is-empty" aria-label="Chưa có số liệu">
                    —
                  </span>
                )}
              </dd>
              {!s.value && <span className="fac-placeholder-pill">Đang cập nhật</span>}
            </div>
          ))}
        </dl>

        <ul className="fac-verified" aria-label="Thông tin đã công bố">
          <li>
            <CalendarDays size={18} aria-hidden="true" />
            <div>
              <span>Thành lập DT FOOD</span>
              <strong>23/05/2018</strong>
            </div>
          </li>
          <li>
            <FileCheck2 size={18} aria-hidden="true" />
            <div>
              <span>Mã số doanh nghiệp</span>
              <strong>4201794039</strong>
            </div>
          </li>
          <li>
            <MapPin size={18} aria-hidden="true" />
            <div>
              <span>Địa điểm</span>
              <strong>KCN Đắc Lộc, Nha Trang</strong>
            </div>
          </li>
          <li>
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <span>Chứng nhận</span>
              <strong>HACCP · ISO · FDA</strong>
            </div>
          </li>
        </ul>
      </section>

      {/* SECTION 4 — PRODUCTION FACILITIES */}
      <section className="fac-facilities" aria-labelledby="fac-facilities-title">
        <div className="fac-head" data-reveal>
          <span className="fac-kicker">Cơ sở vật chất</span>
          <h2 id="fac-facilities-title" className="fac-h2">
            Hạ tầng phục vụ sản xuất
          </h2>
          <p className="fac-lead">
            Từ khuôn viên, hệ thống máy móc đến dây chuyền và kho vận — mỗi khu vực được bố trí
            phục vụ luồng sản xuất liên tục.
          </p>
        </div>

        <div className="fac-fac-layout" data-reveal>
          <figure className="fac-fac-stage">
            <img
              key={currentFacility.id}
              src={resolveAssetUrl(currentFacility.photo.src)}
              alt={currentFacility.photo.alt}
              loading="lazy"
              decoding="async"
            />
            <figcaption>{currentFacility.title}</figcaption>
          </figure>

          <ol className="fac-fac-list">
            {FACILITIES.map((f, idx) => (
              <li
                key={f.id}
                className={`fac-fac-item ${idx === activeFacility ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveFacility(idx)}
                onClick={() => setActiveFacility(idx)}
              >
                <span className="fac-fac-num" aria-hidden="true">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="fac-fac-text">
                  <h3>
                    <button
                      type="button"
                      className="fac-fac-trigger"
                      aria-pressed={idx === activeFacility}
                      onFocus={() => setActiveFacility(idx)}
                    >
                      {f.title}
                    </button>
                  </h3>
                  <p>{f.desc}</p>
                  <ul className="fac-fac-points">
                    {f.points.map((pt) => (
                      <li key={pt}>
                        <Check size={14} aria-hidden="true" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <figure className="fac-fac-inline">
                  <img
                    src={resolveAssetUrl(f.photo.src)}
                    alt={f.photo.alt}
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* SECTION 5 — PRODUCTION PROCESS */}
      <section
        ref={processRef}
        className="fac-process"
        aria-labelledby="fac-process-title"
        style={{ scrollMarginTop: 'calc(var(--header-h) + 16px)' }}
      >
        <div className="fac-head" data-reveal>
          <span className="fac-kicker">Quy trình sản xuất</span>
          <h2 id="fac-process-title" className="fac-h2">
            6 giai đoạn từ nguyên liệu đến tay khách hàng
          </h2>
        </div>

        <ol className="fac-timeline" data-reveal>
          {PROCESS_STEPS.map((step, idx) => (
            <li key={step.title} className="fac-step">
              <span className="fac-step-dot" aria-hidden="true">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div className="fac-step-body">
                <h3>{step.title}</h3>
                <p>{step.text}</p>
                <figure className="fac-step-thumb">
                  <button
                    type="button"
                    onClick={() =>
                      openLightbox(
                        toLightbox(PROCESS_STEPS.map((s) => s.photo)),
                        idx,
                        'Quy trình sản xuất'
                      )
                    }
                    aria-label={`Phóng to ảnh: ${step.photo.alt}`}
                  >
                    <img
                      src={resolveAssetUrl(step.photo.src)}
                      alt={step.photo.alt}
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                </figure>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* SECTION 6 — QUALITY & TECHNOLOGY */}
      <section className="fac-quality" aria-labelledby="fac-quality-title">
        <div className="fac-quality-body" data-reveal>
          <div className="fac-head">
            <span className="fac-kicker">Chất lượng & công nghệ</span>
            <h2 id="fac-quality-title" className="fac-h2">
              Kiểm soát chất lượng ở mọi công đoạn
            </h2>
          </div>

          <div className="fac-q-groups">
            {QUALITY_GROUPS.map(({ icon: Icon, title, items }) => (
              <div key={title} className="fac-q-group">
                <span className="fac-q-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <ul>
                    {items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>

          <div className="fac-certs">
            <span className="fac-certs-label">Chứng nhận</span>
            <div className="fac-cert-row">
              {CERTIFICATIONS.map((c) => (
                <span key={c} className="fac-cert-badge">
                  <BadgeCheck size={16} aria-hidden="true" /> {c}
                </span>
              ))}
            </div>
            <p className="fac-certs-source">
              Thông tin chứng nhận theo công bố tại{' '}
              <a href="https://dtvietnam.com/" target="_blank" rel="noopener noreferrer">
                dtvietnam.com
              </a>
              .
            </p>
          </div>
        </div>

        <div className="fac-q-mosaic" data-reveal>
          {QUALITY_MOSAIC.map((photo, idx) => (
            <figure key={photo.src}>
              <button
                type="button"
                onClick={() =>
                  openLightbox(toLightbox(QUALITY_MOSAIC), idx, 'Phòng R&D & thiết bị')
                }
                aria-label={`Phóng to ảnh: ${photo.alt}`}
              >
                <img
                  src={resolveAssetUrl(photo.src)}
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                />
              </button>
            </figure>
          ))}
        </div>
      </section>

      {/* SECTION 7 — FACTORY GALLERY */}
      <section
        ref={galleryRef}
        className="fac-gallery"
        aria-labelledby="fac-gallery-title"
        style={{ scrollMarginTop: 'calc(var(--header-h) + 16px)' }}
      >
        <div className="fac-gallery-top" data-reveal>
          <div className="fac-head">
            <span className="fac-kicker">Thư viện ảnh</span>
            <h2 id="fac-gallery-title" className="fac-h2">
              Hình ảnh thực tế tại nhà máy
            </h2>
          </div>
          <div className="fac-filters" role="group" aria-label="Lọc ảnh theo khu vực">
            {GALLERY_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className="fac-filter"
                aria-pressed={galleryFilter === f.key}
                onClick={() => setGalleryFilter(f.key)}
              >
                {f.label}
                <span className="fac-filter-count">{galleryCounts[f.key] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="fac-masonry" aria-live="polite">
          {filteredGallery.map((photo, idx) => (
            <figure key={photo.src} className="fac-tile">
              <button
                type="button"
                onClick={() => openLightbox(toLightbox(filteredGallery), idx, galleryTitle)}
                aria-label={`Phóng to ảnh: ${photo.alt}`}
              >
                <img
                  src={resolveAssetUrl(photo.src)}
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                />
                <span className="fac-tile-cap" aria-hidden="true">
                  <span>{photo.alt}</span>
                  <ZoomIn size={14} />
                </span>
              </button>
            </figure>
          ))}
        </div>
        <p className="fac-gallery-hint">
          Chạm hoặc nhấn vào ảnh để xem kích thước lớn. Hiển thị {filteredGallery.length} /{' '}
          {GALLERY.length} ảnh.
        </p>
      </section>

      {/* SECTION 8 — CLOSING */}
      <section className="fac-closing" aria-labelledby="fac-closing-title" data-reveal>
        <img
          className="fac-closing-bg"
          src={resolveAssetUrl(img('gate-hero'))}
          alt=""
          loading="lazy"
          decoding="async"
        />
        <div className="fac-closing-inner">
          <span className="fac-eyebrow">
            <Leaf size={13} aria-hidden="true" /> Cam kết của DT FOOD
          </span>
          <h2 id="fac-closing-title">Chất lượng được kiểm soát từ chính nhà máy</h2>
          <p>
            Mỗi sản phẩm DTNest và KhaNest đều được sản xuất, kiểm tra và đóng gói tại nhà máy ở
            Nha Trang — để khách hàng an tâm về nguồn gốc và chất lượng.
          </p>
          <div className="fac-closing-actions">
            <Link to="/?danh_muc=1" className="fac-btn-gold">
              Xem sản phẩm yến sào <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/lien-he" className="fac-btn-ghost-light">
              Liên hệ hợp tác & tham quan
            </Link>
          </div>
          <ul className="fac-closing-contact">
            <li>
              <MapPin size={15} aria-hidden="true" /> KCN Đắc Lộc, Vĩnh Phương, Nha Trang
            </li>
            <li>
              <Phone size={15} aria-hidden="true" /> 0258.222.6999 – 0833.831.183
            </li>
            <li>
              <Mail size={15} aria-hidden="true" /> info@dtvietnam.com
            </li>
          </ul>
        </div>
      </section>

      <ImageLightbox
        open={lightbox.open}
        images={lightbox.images}
        initialIndex={lightbox.index}
        title={lightbox.title}
        onClose={() => setLightbox((prev) => ({ ...prev, open: false }))}
      />
    </article>
  );
};
