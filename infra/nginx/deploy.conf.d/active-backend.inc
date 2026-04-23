set $backend_upstream http://backend-blue:8080;
proxy_pass $backend_upstream;

