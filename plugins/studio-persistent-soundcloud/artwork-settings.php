<?php
defined('ABSPATH') || exit;
function studio_soundcloud_sanitize_artwork($input) {
    $input = is_array($input) ? $input : array();
    $raw = isset($input['ids']) && is_string($input['ids']) ? explode(',', $input['ids']) : array();
    $ids = array();$seen = array();
    foreach ($raw as $id) {
        $id = absint($id);
        if ($id && !isset($seen[$id]) && wp_attachment_is_image($id)) { $ids[] = $id;$seen[$id] = true; }
    }
    return array('ids' => implode(',', $ids), 'seconds' => max(15, min(300, isset($input['seconds']) ? absint($input['seconds']) : 60)), 'rotate' => empty($input['rotate']) ? 0 : 1);
}
function studio_soundcloud_selected_artwork_ids() {
    $settings = get_option('studio_soundcloud_artwork_settings', array());
    $raw = isset($settings['ids']) && is_string($settings['ids']) ? $settings['ids'] : '';
    return array_values(array_unique(array_filter(array_map('absint', explode(',', $raw)))));
}
function studio_soundcloud_artwork_config() {
    $value = get_option('studio_soundcloud_artwork_settings', array());
    // Only integer IDs travel with the page. Resolve media URLs/alt text on demand.
    return array('imageIds' => studio_soundcloud_selected_artwork_ids(), 'mediaEndpoint' => rest_url('wp/v2/media/'), 'imageEndpoint' => admin_url('admin-ajax.php?action=studio_soundcloud_image'), 'paletteEndpoint' => admin_url('admin-ajax.php?action=studio_soundcloud_palette'), 'seconds' => max(15, min(300, isset($value['seconds']) ? absint($value['seconds']) : 60)), 'rotate' => !empty($value['rotate']));
}
function studio_soundcloud_image() {
    $id = isset($_GET['image']) && is_scalar($_GET['image']) ? absint($_GET['image']) : 0;
    if (!$id || !in_array($id, studio_soundcloud_selected_artwork_ids(), true) || !wp_attachment_is_image($id)) { wp_send_json_error(array('status' => 'not-selected-or-unavailable'), 404);return; }
    $url = studio_soundcloud_media_url(wp_get_attachment_image_url($id, 'large'));
    if (!$url) { $url = studio_soundcloud_media_url(wp_get_attachment_url($id)); }
    if (!$url) { wp_send_json_error(array('status' => 'image-unavailable'), 404);return; }
    wp_send_json_success(array('image' => array('id' => $id, 'url' => $url, 'alt' => sanitize_text_field(get_post_meta($id, '_wp_attachment_image_alt', true)), 'credit' => studio_soundcloud_artwork_credit($id))));
}
function studio_soundcloud_media_url($url) {
    if (!is_string($url) || !$url) { return ''; }
    $host = wp_parse_url(home_url('/'), PHP_URL_HOST);
    $parts = wp_parse_url($url);
    if (!$parts || isset($parts['user']) || isset($parts['pass'])) { return ''; }
    // admin-ajax can see HTTP media URLs behind a TLS proxy even when front-end/REST sees HTTPS.
    if (!isset($parts['scheme']) || 'http' === strtolower($parts['scheme'])) {
        if (isset($parts['host']) && strtolower($parts['host']) === strtolower($host)) { $url = set_url_scheme($url, 'https'); }
        elseif (0 === strpos($url, '/') && 0 !== strpos($url, '//')) { $url = home_url($url, 'https'); }
        else { return ''; }
    }
    return 'https' === wp_parse_url($url, PHP_URL_SCHEME) ? esc_url_raw($url) : '';
}
add_action('wp_ajax_studio_soundcloud_image', 'studio_soundcloud_image');
add_action('wp_ajax_nopriv_studio_soundcloud_image', 'studio_soundcloud_image');
add_action('admin_init', function () {
    register_setting('studio_soundcloud_artwork_group', 'studio_soundcloud_artwork_settings', array('type' => 'array', 'sanitize_callback' => 'studio_soundcloud_sanitize_artwork', 'default' => array()));
});
add_action('admin_menu', function () {
    add_options_page('Studio Listening Room', 'Studio Listening Room', 'manage_options', 'studio-listening-room', 'studio_soundcloud_artwork_page');
});
add_action('admin_enqueue_scripts', function ($hook) {
    if ('settings_page_studio-listening-room' !== $hook || !current_user_can('manage_options')) { return; }
    wp_enqueue_media();
    wp_enqueue_script('studio-soundcloud-artwork-admin', plugin_dir_url(__FILE__) . 'artwork-admin.js', array('jquery'), '1.7.1', true);
});
function studio_soundcloud_artwork_page() {
    if (!current_user_can('manage_options')) { return; }
    $value = studio_soundcloud_sanitize_artwork(get_option('studio_soundcloud_artwork_settings', array()));
    echo '<div class="wrap"><h1>Studio Listening Room</h1><p>Select images to publish in the player. Only the chosen images are used. Artwork and palette rotation do not control physical lights.</p><form method="post" action="options.php">';
    settings_fields('studio_soundcloud_artwork_group');
    echo '<p><button type="button" class="button" id="ssc-choose-artwork">Choose artwork from Media Library</button> <button type="button" class="button" id="ssc-clear-artwork">Clear artwork</button></p><p id="ssc-artwork-count">' . esc_html(count(array_filter(explode(',', $value['ids'])))) . ' images selected</p>';
    echo '<input type="hidden" id="ssc-artwork-ids" name="studio_soundcloud_artwork_settings[ids]" value="' . esc_attr($value['ids']) . '">';
    echo '<p><label><input type="checkbox" name="studio_soundcloud_artwork_settings[rotate]" value="1" ' . checked($value['rotate'], 1, false) . '> Rotate artwork while music is playing</label></p>';
    echo '<p><label>Seconds between images <input type="number" min="15" max="300" name="studio_soundcloud_artwork_settings[seconds]" value="' . esc_attr($value['seconds']) . '"></label></p><p>Playback pause freezes rotation. Reduced-motion preference disables automatic rotation; manual Next artwork remains available. Images are shuffled without an immediate repeat. There is no fixed player selection limit. Images load on demand and shuffle through the full selection before repeating. Choose public artwork you intend visitors to see.</p>';
    submit_button();echo '</form></div>';
}
