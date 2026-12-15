#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock
cd ~/watch-party
pkill -f "node server.js" 2>/dev/null
pkill -f "cloudflared" 2>/dev/null
nohup node server.js > server.log 2>&1 &
echo "Starting MX Watch Party Pro..."
cloudflared tunnel --url http://localhost:3000 2>&1 | grep --line-buffered -oE 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' | awk '{print "\n✅ TUMHARI LINK (HOST):\n" $1 "/?host=farhan123\n\n✅ DOSTO KI LINK (GUEST):\n" $1 "/\n"; fflush()}'
