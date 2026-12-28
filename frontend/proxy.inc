# giu nguyen Host va giao thuc goc, neu khong WebSocket bi tu choi vi khac origin
proxy_set_header Host $http_host;
# thieu dong nay Spring bo mat so cong khi so sanh origin
proxy_set_header X-Forwarded-Host $http_host;
proxy_set_header X-Forwarded-Proto $forwarded_proto;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_http_version 1.1;
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection $connection_upgrade;
proxy_read_timeout 1h;
