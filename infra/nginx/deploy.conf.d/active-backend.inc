resolver 127.0.0.11 valid=30s ipv6=off;
set $backend_upstream http://backend-green:8080;
proxy_pass $backend_upstream;
