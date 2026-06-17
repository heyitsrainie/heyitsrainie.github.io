#!/bin/bash
echo "=== 1. 构建项目 ==="
npx vite build --outDir dist

echo ""
echo "=== 2. 部署到 Cloudflare Pages ==="
echo "注意：首次使用会弹出浏览器让你登录 Cloudflare，登录后就会自动上传。"
echo ""
npx wrangler pages deploy dist --project-name=yuqinggu-homepage --branch=main

echo ""
echo "=== 部署完成！==="
echo "Cloudflare 会给你一个 .pages.dev 的临时域名"
echo "之后可以在 Cloudflare Dashboard 里绑定 yuqinggu.com"
