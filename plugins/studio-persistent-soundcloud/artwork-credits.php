<?php
defined('ABSPATH') || exit;
function studio_soundcloud_artwork_credit($id) {
    return array('title' => sanitize_text_field(get_post_meta($id, '_studio_artwork_title', true)), 'year' => sanitize_text_field(get_post_meta($id, '_studio_artwork_year', true)), 'artist' => sanitize_text_field(get_post_meta($id, '_studio_artwork_artist', true)));
}
add_filter('attachment_fields_to_edit', function ($fields, $post) {
    if (!wp_attachment_is_image($post->ID)) { return $fields; }
    foreach (array('title' => 'Artwork title', 'year' => 'Artwork production year', 'artist' => 'Artwork artist') as $key => $label) {
        $fields['studio_artwork_' . $key] = array('label' => $label, 'input' => 'text', 'value' => get_post_meta($post->ID, '_studio_artwork_' . $key, true), 'helps' => 'Verified artwork information for the player credit. Leave unknown details blank.');
    }
    return $fields;
}, 10, 2);
add_filter('attachment_fields_to_save', function ($post, $attachment) {
    if (!isset($post['ID']) || !current_user_can('edit_post', $post['ID'])) { return $post; }
    foreach (array('title', 'year', 'artist') as $key) {
        $field = 'studio_artwork_' . $key;
        if (isset($attachment[$field]) && is_scalar($attachment[$field])) { update_post_meta($post['ID'], '_' . $field, sanitize_text_field($attachment[$field])); }
    }
    return $post;
}, 10, 2);
// Keep native media fallback credits limited to the explicitly published player selection.
add_action('rest_api_init', function () {
    register_rest_field('attachment', 'studio_artwork_credit', array(
        'get_callback' => function ($object) {
            $id = isset($object['id']) ? absint($object['id']) : 0;
            return in_array($id, studio_soundcloud_selected_artwork_ids(), true) ? studio_soundcloud_artwork_credit($id) : null;
        },
        'schema' => array('type' => array('object', 'null'), 'readonly' => true, 'context' => array('view', 'edit'))
    ));
});
