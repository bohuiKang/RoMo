set $backend_upstream http://backend-green:8080;
proxy_pass $backend_upstream;
