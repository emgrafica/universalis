<?php
/** Scoped, explicit migration of the owned Fieldnotes Page to the shared native case template. */
defined('ABSPATH') || exit;
function studio_landscape_apply_case_release() {
    global $wpdb;
    if (!current_user_can('manage_options') || !defined('SEMPLICE_REV_TABLE')) {
        return new WP_Error('guard', 'Administrator access and native Semplice storage are required.');
    }
    $id = (int) get_option('studio_landscape_page');
    $post = get_post($id);
    if (!$post || $post->post_type !== 'page' || $post->post_name !== 'fieldnotes-1035' || !get_post_meta($id, '_studio_landscape_owned', true) || !current_user_can('edit_post', $id)) {
        return new WP_Error('ownership', 'The owned Fieldnotes Page was not found.');
    }
    if (get_post_meta($id, '_studio_landscape_release', true) === '1.1.0') return true;
    foreach (array('studio_project_categories', 'studio_publication_byline', 'studio_public_facts', 'studio_reader_footer') as $shortcode) {
        if (!shortcode_exists($shortcode)) return new WP_Error('dependency', 'The shared case-study module is unavailable: '.$shortcode);
    }
    $spec = json_decode(file_get_contents(__DIR__.'/case-study-release.json'), true);
    $before = get_post_meta($id, '_semplice_content', true);
    $expected = json_decode(file_get_contents(__DIR__.'/article-before-1.1.0.json'), true);
    $after = file_get_contents(__DIR__.'/article-native.json');
    if (!$spec || !is_array($expected) || !is_array(json_decode($after, true))) return new WP_Error('invalid', 'The release files could not be validated.');
    if (json_decode($before, true) != $expected) return new WP_Error('changed', 'The published article differs from the reviewed version. Its edits have been preserved; reconcile them before applying this template.');
    $revisions = get_post_meta($id, '_semplice_revisions', true);
    if (($revisions['active'] ?? '') !== 'latest_version' || ($revisions['published'] ?? '') !== 'latest_version') return new WP_Error('revision', 'A different Semplice revision is active. No article changes were made.');
    $row = $wpdb->get_row($wpdb->prepare('SELECT ID,content FROM '.SEMPLICE_REV_TABLE.' WHERE post_id=%d AND revision_id=%s', $id, 'latest_version'));
    if (!$row || json_decode($row->content, true) != json_decode($before, true)) return new WP_Error('concurrent', 'Unpublished editor changes were found. No article changes were made.');
    $categories = array();
    foreach ($spec['categories'] as $slug) {
        $term = get_term_by('slug', $slug, 'category');
        if (!$term) return new WP_Error('category', 'The standard case-study category is missing: '.$slug);
        $categories[] = (int) $term->term_id;
    }
    $backup_key = '_studio_landscape_before_case_1_1_0';
    if (!get_post_meta($id, $backup_key, true)) {
        $backup = array('content'=>$before, 'revision_content'=>$row->content, 'revision_id'=>(int)$row->ID, 'revisions'=>$revisions, 'settings'=>get_post_meta($id, '_semplice_post_settings', true), 'author'=>$post->post_author, 'profile'=>get_post_meta($id, '_studio_classification_profile', true), 'facts'=>get_post_meta($id, '_studio_public_facts', true), 'categories'=>wp_get_object_terms($id, 'category', array('fields'=>'ids')), 'tags'=>wp_get_object_terms($id, 'post_tag', array('fields'=>'ids')));
        if (!add_post_meta($id, $backup_key, wp_slash(wp_json_encode($backup)), true)) return new WP_Error('backup', 'The article backup could not be saved. No article changes were made.');
    }
    $written = $wpdb->update(SEMPLICE_REV_TABLE, array('content'=>$after), array('ID'=>$row->ID, 'content'=>$row->content), array('%s'), array('%d','%s'));
    if ($written !== 1) return new WP_Error('concurrent', 'The editor revision changed during publication. The article was preserved.');
    if (!update_post_meta($id, '_semplice_content', wp_slash($after), $before)) {
        $wpdb->update(SEMPLICE_REV_TABLE, array('content'=>$row->content), array('ID'=>$row->ID, 'content'=>$after), array('%s'), array('%d','%s'));
        return new WP_Error('write', 'The article changed during publication. The editor revision was restored.');
    }
    update_post_meta($id, '_studio_classification_profile', wp_slash(wp_json_encode($spec['profile'])));
    update_post_meta($id, '_studio_public_facts', array('note'=>$spec['note']));
    wp_set_object_terms($id, $categories, 'category');
    wp_set_object_terms($id, $spec['tags'], 'post_tag');
    update_post_meta($id, '_studio_case_template_version', $spec['templateVersion']);
    update_post_meta($id, '_studio_landscape_release', $spec['version']);
    // Preserve the existing author, permalink, publication date and SEO settings.
    wp_update_post(array('ID'=>$id, 'post_modified'=>current_time('mysql'), 'post_modified_gmt'=>current_time('mysql', true)));
    clean_post_cache($id);
    return true;
}
