<?php
defined('ABSPATH') || exit;
// Same-origin colour metadata only for artwork explicitly selected by the administrator.
function studio_soundcloud_palette() {
    $id = isset($_GET['image']) && is_scalar($_GET['image']) ? absint($_GET['image']) : 0;
    $selected = studio_soundcloud_selected_artwork_ids();
    if (!$id || !in_array($id, $selected, true)) { wp_send_json_error(array('status' => 'not-selected'), 404); return; }
    $path = get_attached_file($id);
    if (!$path || !is_file($path)) { wp_send_json_success(array('palette' => array(), 'status' => 'local-image-unavailable')); return; }
    $meta = wp_get_attachment_metadata($id);
    if (isset($meta['sizes']['medium']['file'])) {
        $medium = dirname($path) . '/' . basename($meta['sizes']['medium']['file']);
        if (is_file($medium)) { $path = $medium; }
    }
    $uploads = wp_get_upload_dir();$base = realpath($uploads['basedir']);$path = realpath($path);
    if (!$base || !$path || 0 !== strpos($path, $base . DIRECTORY_SEPARATOR)) { wp_send_json_success(array('palette' => array(), 'status' => 'nonlocal-image')); return; }
    $key = 'ssc_palette_161_' . md5($id . '|' . $path . '|' . filemtime($path) . '|' . filesize($path));
    $result = get_transient($key);
    if (false === $result) {
        $result = studio_soundcloud_sample_palette($path);
        set_transient($key, $result, !empty($result['palette']) ? DAY_IN_SECONDS : 10 * MINUTE_IN_SECONDS);
    }
    wp_send_json_success($result);
}
function studio_soundcloud_sample_palette($path) {
    $empty = array('palette' => array(), 'status' => 'sampling-unavailable');
    if (!is_file($path) || filesize($path) > 8 * 1024 * 1024) { return $empty; }
    $size = @getimagesize($path);
    if (!$size || $size[0] < 1 || $size[1] < 1 || $size[0] * $size[1] > 16000000) { return $empty; }
    $pixels = array();
    if (function_exists('imagecreatefromstring')) {
        $image = @imagecreatefromstring(file_get_contents($path));
        if (!$image) { return $empty; }
        $thumb = imagecreatetruecolor(32, 32);imagealphablending($thumb, false);imagesavealpha($thumb, true);
        imagecopyresampled($thumb, $image, 0, 0, 0, 0, 32, 32, imagesx($image), imagesy($image));
        for ($y = 0; $y < 32; $y++) { for ($x = 0; $x < 32; $x++) {
            $c = imagecolorat($thumb, $x, $y);
            $pixels[] = array(($c >> 16) & 255, ($c >> 8) & 255, $c & 255, 255 - (int) round((($c >> 24) & 127) * 255 / 127));
        } }
        if (is_resource($image)) { imagedestroy($image); } if (is_resource($thumb)) { imagedestroy($thumb); } unset($image, $thumb);
    } elseif (class_exists('Imagick')) {
        try {
            $image = new Imagick();$image->readImage($path . '[0]');$image->setIteratorIndex(0);$image->transformImageColorspace(Imagick::COLORSPACE_SRGB);$image->thumbnailImage(32, 32, false);
            foreach ($image->getPixelIterator() as $row) { foreach ($row as $pixel) {
                $c = $pixel->getColor(true);$pixels[] = array((int) round($c['r'] * 255), (int) round($c['g'] * 255), (int) round($c['b'] * 255), (int) round($c['a'] * 255));
            } }
            $image->clear();
        } catch (Exception $e) { return $empty; }
    } else { return $empty; }
    $palette = studio_soundcloud_palette_from_pixels($pixels);
    return array('palette' => $palette, 'status' => $palette ? 'sampled-local-media' : 'no-colour-samples');
}
function studio_soundcloud_palette_from_pixels($pixels) {
    $bins = array();
    foreach ($pixels as $p) {
        if ($p[3] < 128 || max($p[0], $p[1], $p[2]) < 20 || min($p[0], $p[1], $p[2]) > 240) { continue; }
        $key = ($p[0] >> 5) . ',' . ($p[1] >> 5) . ',' . ($p[2] >> 5);
        if (!isset($bins[$key])) { $bins[$key] = array('count' => 0, 'r' => 0, 'g' => 0, 'b' => 0); }
        $bins[$key]['count']++;$bins[$key]['r'] += $p[0];$bins[$key]['g'] += $p[1];$bins[$key]['b'] += $p[2];
    }
    usort($bins, function ($a, $b) { return $b['count'] <=> $a['count']; });
    $result = array();
    foreach (array_slice($bins, 0, 3) as $b) { $result[] = array((int) round($b['r'] / $b['count']), (int) round($b['g'] / $b['count']), (int) round($b['b'] / $b['count'])); }
    return $result;
}
add_action('wp_ajax_studio_soundcloud_palette', 'studio_soundcloud_palette');
add_action('wp_ajax_nopriv_studio_soundcloud_palette', 'studio_soundcloud_palette');
