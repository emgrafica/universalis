<?php
/**
 * Plugin Name: Leic Aimhréidh — Seasonal Profile Cover
 * Description: Presents the seasonal Profile cover and A Year in Particles in the studio theme.
 * Version: 1.1.25
 * Author: Emgrafica
 */
defined('ABSPATH') || exit;

const EXPO_LEIC_VERSION = '1.1.25';
const EXPO_LEIC_FIELDNOTES_ID = 51474;

function expo_leic_fieldnotes_controls() {
    $case_url = home_url('/project/leic-aimhreidh-a-year-in-particles');
    return '<div role="navigation" class="expo-leic-field-tools" aria-label="Fieldnotes artwork">'
        . '<a class="studio-action" href="#section_fn_title" data-fieldnotes-read>Read the fieldnotes <span aria-hidden="true">↓</span></a>'
        . '<a class="studio-action" href="' . esc_url($case_url) . '">A Year in Particles <span aria-hidden="true">↗</span></a>'
        . '<button class="studio-action" type="button" data-fieldnotes-fullscreen>Full screen</button>'
        . '</div>';
}

add_filter('wp_preload_resources', static function ($resources) {
    if (is_page(9) && !is_preview() && wp_parse_url(home_url(), PHP_URL_HOST) === 'expo.emgrafica.com') {
        $resources[] = array(
            'href' => plugin_dir_url(__FILE__) . 'scene/assets/Seasons_0000_Spring.png',
            'as' => 'image',
            'fetchpriority' => 'high',
        );
    }
    return $resources;
});

add_action('wp_enqueue_scripts', static function () {
    if (wp_parse_url(home_url(), PHP_URL_HOST) !== 'expo.emgrafica.com' || is_preview()) {
        return;
    }
    $base = plugin_dir_url(__FILE__);
    wp_enqueue_style('expo-leic-studio-theme', $base . 'studio-theme.css', array(), EXPO_LEIC_VERSION);
    wp_enqueue_style('expo-leic-seasons', $base . 'profile-cover.css', array('expo-leic-studio-theme'), EXPO_LEIC_VERSION);
    wp_enqueue_script('expo-leic-seasons', $base . 'profile-cover.js', array(), EXPO_LEIC_VERSION, true);
    $controls = wp_json_encode(expo_leic_fieldnotes_controls(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    wp_add_inline_script('expo-leic-seasons', 'window.expoLeicFieldnotesControls = ' . $controls . ';', 'before');
});

add_filter('do_shortcode_tag', static function ($output, $tag) {
    if ($tag !== 'studio_landscape_scene' || is_preview()) {
        return $output;
    }
    if ((int) get_the_ID() !== EXPO_LEIC_FIELDNOTES_ID && get_queried_object_id() !== EXPO_LEIC_FIELDNOTES_ID) {
        return $output;
    }
    return $output . expo_leic_fieldnotes_controls();
}, 10, 2);
