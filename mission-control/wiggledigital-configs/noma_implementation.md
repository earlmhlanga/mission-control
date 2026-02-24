### Server-Level Optimizations (Apache/.htaccess)

#### 1. Enable Gzip Compression
```apache
<IfModule mod_deflate.c>
  # Compress HTML, CSS, JavaScript, Text, XML and fonts
  AddOutputFilterByType DEFLATE application/javascript
  AddOutputFilterByType DEFLATE application/rss+xml
  AddOutputFilterByType DEFLATE application/vnd.ms-fontobject
  AddOutputFilterByType DEFLATE application/x-font
  AddOutputFilterByType DEFLATE application/x-font-opentype
  AddOutputFilterByType DEFLATE application/x-font-otf
  AddOutputFilterByType DEFLATE application/x-font-truetype
  AddOutputFilterByType DEFLATE application/x-font-ttf
  AddOutputFilterByType DEFLATE application/x-javascript
  AddOutputFilterByType DEFLATE application/xhtml+xml
  AddOutputFilterByType DEFLATE application/xml
  AddOutputFilterByType DEFLATE font/opentype
  AddOutputFilterByType DEFLATE font/otf
  AddOutputFilterByType DEFLATE font/ttf
  AddOutputFilterByType DEFLATE image/svg+xml
  AddOutputFilterByType DEFLATE image/x-icon
  AddOutputFilterByType DEFLATE text/css
  AddOutputFilterByType DEFLATE text/html
  AddOutputFilterByType DEFLATE text/javascript
  AddOutputFilterByType DEFLATE text/plain
  AddOutputFilterByType DEFLATE text/xml

  # Remove browser bugs (only needed for really old browsers)
  BrowserMatch ^Mozilla/4 gzip-only-text/html
  BrowserMatch ^Mozilla/4\.0[678] no-gzip
  BrowserMatch \bMSIE !no-gzip !gzip-only-text/html
</IfModule>
```

#### 2. Fix Redirect Chain (non-www to www)
Add this to the top of `.htaccess` before the WordPress block:
```apache
RewriteEngine On
RewriteCond %{HTTP_HOST} ^wiggledigital\.co\.za [NC]
RewriteRule ^(.*)$ https://www.wiggledigital.co.za/$1 [L,R=301]
```

#### 3. Implement Redis Object Caching (wp-config.php)
Add these lines to `wp-config.php` before `/* That's all, stop editing! Happy publishing. */`:
```php
/** Redis Configuration */
define( 'WP_REDIS_HOST', '127.0.0.1' ); // Usually localhost
define( 'WP_REDIS_PORT', 6379 );
define( 'WP_REDIS_DATABASE', 0 ); // Change if multiple sites on same Redis
define( 'WP_CACHE_KEY_SALT', 'wiggledigital_' );
define( 'WP_CACHE', true );
```
*Note: This requires the 'Redis Object Cache' plugin to be installed and enabled.*
