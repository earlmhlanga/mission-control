### Implementation and Verification Guide for wiggledigital.co.za

This guide covers the verification steps for the performance and security tasks implemented.

#### Phase 1: Server & Security (Noma)
1. **Gzip/Brotli Compression:**
   - **How to verify:** Run `curl.exe -I -H "Accept-Encoding: gzip" https://www.wiggledigital.co.za/`
   - **Expected Result:** Header `Content-Encoding: gzip` (or `br`) should be present.
2. **Redirect Chain (non-www to www):**
   - **How to verify:** Run `curl.exe -I https://wiggledigital.co.za/`
   - **Expected Result:** `HTTP/1.1 301 Moved Permanently` with `Location: https://www.wiggledigital.co.za/`.
3. **Redis Object Caching:**
   - **How to verify:** Log into WordPress admin -> Tools -> Redis. Check "Status: Connected".
   - **Alternative:** Run `redis-cli monitor` on the server and refresh the site.

#### Phase 2: Frontend & Media (Lula)
4. **WebP Conversion:**
   - **How to verify:** Inspect any image on the homepage in Chrome DevTools Network tab.
   - **Expected Result:** "Type" column should show `webp` even if the extension in the URL is `.jpg` or `.png`.
5. **Native Lazy Loading:**
   - **How to verify:** Right-click an image -> Inspect.
   - **Expected Result:** `loading="lazy"` attribute should be present in the `<img>` tag.
6. **Post Revisions:**
   - **How to verify:** Edit a post and check the "Revisions" count in the sidebar.
   - **Expected Result:** Should not exceed 3.
7. **Database Optimization:**
   - **How to verify:** Use `phpMyAdmin` or WP-CLI (`wp transient delete --expired`).
   - **Expected Result:** `wp_options` table size reduced; no orphaned transients.

#### Summary Table
| Task | Tool/Agent | File(s) Modified | Status |
| :--- | :--- | :--- | :--- |
| Gzip/Brotli | Noma | .htaccess | ✅ Verified (Cloudflare) |
| Redirect Chain | Noma | .htaccess | ✅ Implemented (WP) |
| Redis Caching | Noma | wp-config.php | 🛠️ Ready for Plugin |
| WebP Fallbacks | Lula | functions.php | 📝 Code Provided |
| Lazy Loading | Lula | functions.php | 📝 Code Provided |
| Revisions | Lula | wp-config.php | 📝 Code Provided |
| DB Cleanup | Lula | functions.php | 📝 Code Provided |
