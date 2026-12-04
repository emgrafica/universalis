<?php
/** Cassiopeia project visualiser and portfolio card. */
defined('ABSPATH') || exit;

add_action('template_redirect', function () {
    global $wp;
    if (trim($wp->request, '/') === 'cassiopeia') {
        wp_safe_redirect(home_url('/project/cassiopeia'), 302);
        exit;
    }
    if (!is_singular('project') || get_queried_object()->post_name !== 'cassiopeia'
        || ($_GET['studio_cassiopeia_viewer'] ?? '') !== '1') { return; }
    $viewer = file_get_contents(__DIR__ . '/cassiopeia/index.html');
    if ($viewer === false) { return; }
    $base = '<base href="' . esc_url(plugin_dir_url(__FILE__) . 'cassiopeia/') . '">';
    $viewer = str_replace('<!-- studio-cassiopeia-base -->', $base, $viewer);
    $images = studio_soundcloud_selected_artwork_ids();
    $cover = $images ? studio_soundcloud_media_url(wp_get_attachment_image_url($images[0], 'large')) : '';
    if ($cover) {
        $viewer = str_replace('src="../assets/mu-mark.svg"', 'src="' . esc_url($cover) . '"', $viewer);
    }
    status_header(200);
    header('Content-Type: text/html; charset=UTF-8');
    echo $viewer;
    exit;
}, 0);

add_shortcode('studio_cassiopeia', function ($attributes) {
    $attributes = shortcode_atts(array('phase' => 'alpha'), $attributes, 'studio_cassiopeia');
    $stages = array('alpha', 'beta', 'gamma', 'delta', 'epsilon');
    $phase = in_array($attributes['phase'], $stages, true) ? $attributes['phase'] : 'alpha';
    $source = add_query_arg(array('studio_cassiopeia_viewer' => '1', 'phase' => $phase), home_url('/project/cassiopeia'));
    return '<iframe title="Cassiopeia · Interactive artwork" src="' . esc_url($source) .
        '" loading="lazy" allow="fullscreen; microphone" allowfullscreen style="display:block;width:100%;height:78svh;min-height:320px;border:0;background:#000"></iframe>';
});

add_filter('studio_tiso_portfolio_entries', function ($entries) {
    $ids = array_column($entries, 'id');
    if (!in_array('project-51388', $ids, true)) { return $entries; }
    $project_url = home_url('/project/cassiopeia');
    $entries = array_values(array_filter($entries, static function ($entry) {
        $path = trim((string) wp_parse_url($entry['url'], PHP_URL_PATH), '/');
        return $entry['id'] !== 'cassiopeia-series'
            && strcasecmp(trim($entry['title']), 'Cassiopeia') !== 0
            && !in_array($path, array('cassiopeia', 'project/cassiopeia'), true);
    }));
    array_splice($entries, 3, 0, array(array(
        'id' => 'cassiopeia-series',
        'title' => 'Cassiopeia',
        'url' => $project_url,
        'directArticle' => true,
        'asset' => '',
        'particlePreview' => array(
            'src' => plugin_dir_url(__FILE__) . 'cassiopeia/pentagram.html?ver=' . filemtime(__DIR__ . '/cassiopeia/pentagram.html'),
            'title' => 'Cassiopeia pentagon · Galericulata',
        ),
        'summary' => 'Turn the filled Galericulata particle pentagon to spread its grains across the frame and reveal the five stars of Cassiopeia. Reverse the turn to bring the particles back together.',
        'fallback' => plugin_dir_url(__FILE__) . 'cassiopeia/constellation.svg',
        'categories' => array(array('slug' => 'ai-and-technology', 'name' => 'AI and technology')),
        'tags' => array(array('slug' => 'interaction-design', 'name' => 'Interaction design')),
    )));
    return $entries;
}, 25);
