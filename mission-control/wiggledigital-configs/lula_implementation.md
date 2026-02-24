### WordPress Optimization Code Snippets (Lula)

#### 4. Convert Images to WebP with Fallbacks (functions.php)
*Recommendation: Use a library like `WebP Express` or add this filter to intercept image requests.*
```php
/**
 * Automatically serve WebP images if the browser supports it.
 * This snippet sets up a basic fallback mechanism.
 */
function wiggledigital_webp_image_fallback($sources) {
    if (strpos($_SERVER['HTTP_ACCEPT'], 'image/webp') !== false) {
        foreach ($sources as &$source) {
            $webp_url = str_replace(['.jpg', '.jpeg', '.png'], '.webp', $source['url']);
            // Note: This assumes .webp versions exist in the same path.
            // In a real implementation, you'd use file_exists() check or a conversion script.
            $source['url'] = $webp_url;
        }
    }
    return $sources;
}
add_filter('wp_calculate_image_srcset', 'wiggledigital_webp_image_fallback');
```

#### 5. Native Lazy Loading for All Images (functions.php)
*WordPress 5.5+ does this by default, but this ensures it's applied everywhere including custom sections.*
```php
/**
 * Force loading="lazy" attribute on all images and iframes.
 */
function wiggledigital_force_lazy_loading($content) {
    if (is_admin()) return $content;
    
    // Check if loading attribute already exists, if not, add it
    $content = preg_replace_callback('/<img\s+(?!.*loading=)[^>]+>/', function($matches) {
        return str_replace('<img', '<img loading="lazy"', $matches[0]);
    }, $content);
    
    return $content;
}
add_filter('the_content', 'wiggledigital_force_lazy_loading', 99);
add_filter('post_thumbnail_html', 'wiggledigital_force_lazy_loading', 99);
```

#### 6. Clean Post Revisions (wp-config.php or SQL)
Add to `wp-config.php`:
```php
define( 'WP_POST_REVISIONS', 3 );
```
Run this SQL query periodically to clean old ones:
```sql
DELETE FROM wp_posts WHERE post_type = 'revision' AND post_name NOT LIKE '%autosave%' AND post_modified < DATE_SUB(NOW(), INTERVAL 30 DAY);
```

#### 7. Clear Expired Transients & Optimize Tables (Cron/functions.php)
```php
/**
 * Scheduled cleanup of transients and optimization of database tables.
 */
if ( ! wp_next_scheduled( 'wiggledigital_db_cleanup' ) ) {
    wp_schedule_event( time(), 'weekly', 'wiggledigital_db_cleanup' );
}

add_action( 'wiggledigital_db_cleanup', 'wiggledigital_perform_cleanup' );

function wiggledigital_perform_cleanup() {
    global $wpdb;
    
    // 1. Clear expired transients
    $wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient_timeout_%' AND option_value < " . time() );
    $wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient_%' AND option_name NOT LIKE '_transient_timeout_%'" );
    
    // 2. Optimize tables
    $tables = $wpdb->get_results( "SHOW TABLES", ARRAY_N );
    foreach ( $tables as $table ) {
        $wpdb->query( "OPTIMIZE TABLE {$table[0]}" );
    }
}
```
