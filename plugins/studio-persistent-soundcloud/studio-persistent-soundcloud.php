<?php
/**
 * Plugin Name: Studio Persistent SoundCloud
 * Description: A persistent, visitor-started SoundCloud playlist player for Semplice Single App Mode.
 * Version: 1.19.30
 * Requires PHP: 7.4
 */
defined('ABSPATH') || exit;
require_once __DIR__ . '/artwork-settings.php';
require_once __DIR__ . '/artwork-credits.php';
require_once __DIR__ . '/palette.php';
require_once __DIR__ . '/musica-pages.php';
require_once __DIR__ . '/cassiopeia-portfolio.php';
add_action('wp_enqueue_scripts', function () {
    if (is_admin() || is_feed()) { return; }
    $base = plugin_dir_url(__FILE__);
    wp_enqueue_style('studio-persistent-soundcloud', $base . 'player.css', array(), '1.19.26.' . filemtime(__DIR__ . '/player.css'));
    wp_enqueue_script('studio-soundcloud-waveform', $base . 'waveform.js', array(), '1.19.26', true);
    wp_enqueue_script('mu-camera-particles', $base . 'camera-particles.js', array(), '1.19.26', true);
    wp_enqueue_script('mu-audio-response', $base . 'audio-response.js', array(), '1.19.26', true);
    wp_enqueue_script('studio-soundcloud-playlist', $base . 'playlist.js', array(), '1.19.26', true);
    wp_enqueue_script('studio-soundcloud-presentation', $base . 'presentation.js', array(), '1.19.26', true);
    wp_enqueue_script('studio-soundcloud-ambience', $base . 'ambience.js', array(), '1.19.26', true);
    $mu_font = get_template_directory() . '/assets/fonts/gambetta-italic.woff2';
    if (is_readable($mu_font)) {
        wp_add_inline_style('studio-persistent-soundcloud', '@font-face{font-family:MU-Gambetta;src:url("' . esc_url(get_template_directory_uri() . '/assets/fonts/gambetta-italic.woff2') . '") format("woff2");font-style:italic;font-weight:300 700;font-display:swap;}');
    }
    wp_enqueue_script('mu-visual-journey', $base . 'visual-journey.js', array(), '1.19.26', true);
    wp_enqueue_script('mu-vitruvian-samples', $base . 'vitruvian-samples.js', array(), '1.19.26', true);
    wp_enqueue_script('mu-iisa-profiles', $base . 'iisa-profiles.js', array(), '1.19.26', true);
    wp_enqueue_script('mu-visuals', $base . 'visuals.js', array('mu-vitruvian-samples', 'mu-visual-journey','mu-iisa-profiles'), '1.19.30', true);
    wp_enqueue_script('mu-motion', $base . 'vendor/motion-14.6.0.js', array(), '14.6.0', true);
    wp_enqueue_script('mu-orbit-launcher', $base . 'orbit-launcher.js', array('mu-motion'), '1.19.26', true);
    wp_enqueue_script('studio-persistent-soundcloud', $base . 'player.js', array('studio-soundcloud-waveform', 'mu-camera-particles', 'mu-audio-response', 'studio-soundcloud-playlist', 'studio-soundcloud-presentation', 'studio-soundcloud-ambience', 'mu-orbit-launcher', 'mu-visuals'), '1.19.26.' . filemtime(__DIR__.'/player.js'), true);
    wp_enqueue_script('mu-experience', $base . 'experience.js', array('studio-persistent-soundcloud'), '1.19.26', true);
    $config = array(
        'playlist' => 'https://soundcloud.com/emgrafica/sets/beautiful-aural-aesthetics',
        'title' => 'Beautiful Aural Aesthetics',
        'profile' => 'https://soundcloud.com/emgrafica',
        'launcherLabel' => 'Musica Universalis',
        'artwork' => studio_soundcloud_artwork_config(),
        'artworkEndpoint' => admin_url('admin-ajax.php?action=studio_soundcloud_artwork')
    );
    wp_add_inline_script('studio-persistent-soundcloud', 'window.StudioSoundCloudConfig = ' . wp_json_encode($config) . ';', 'before');
}, 30);

// Optional explicit footer placement; otherwise the script uses the existing profile-icon row.
add_shortcode('studio_music_launcher', function () { return '<span class="ssc-launcher-slot" data-studio-music-launcher></span>'; });

// Public read-only metadata for this fixed playlist. No arbitrary URL proxy or API credentials.
function studio_soundcloud_artwork() {
    $cached = get_transient('studio_soundcloud_artwork_v150');
    if (false !== $cached) { wp_send_json_success(array('artwork' => $cached)); return; }
    $endpoint = 'https://soundcloud.com/oembed?format=json&url=' . rawurlencode('https://soundcloud.com/emgrafica/sets/beautiful-aural-aesthetics');
    $response = wp_remote_get($endpoint, array('timeout' => 5, 'redirection' => 0, 'limit_response_size' => 65536));
    $artwork = '';
    if (!is_wp_error($response) && 200 === wp_remote_retrieve_response_code($response)) {
        $data = json_decode(wp_remote_retrieve_body($response), true);
        $url = isset($data['thumbnail_url']) && is_string($data['thumbnail_url']) ? $data['thumbnail_url'] : '';
        $parts = wp_parse_url($url);
        if (is_array($parts) && isset($parts['scheme'], $parts['host']) && 'https' === $parts['scheme'] && !isset($parts['user']) && !isset($parts['pass']) && !isset($parts['port']) && preg_match('/(^|\.)sndcdn\.com$/i', $parts['host'])) {
            $artwork = esc_url_raw($url);
        }
    }
    set_transient('studio_soundcloud_artwork_v150', $artwork, $artwork ? 12 * HOUR_IN_SECONDS : 10 * MINUTE_IN_SECONDS);
    wp_send_json_success(array('artwork' => $artwork));
}
add_action('wp_ajax_studio_soundcloud_artwork', 'studio_soundcloud_artwork');
add_action('wp_ajax_nopriv_studio_soundcloud_artwork', 'studio_soundcloud_artwork');
