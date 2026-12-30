FROM dtlab-runtime:php-1
WORKDIR /app
LABEL vn.upbase.lab="1a"
LABEL vn.upbase.version="v1"
COPY release.txt /usr/local/share/dt-release.txt
USER 24001:24001
EXPOSE 8000
CMD ["dt-start"]
