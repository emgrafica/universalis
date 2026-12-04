<?php
/**
 * Plugin Name: Studio Expo ’67
 * Description: Musica Universalis particle construction, native Semplice article and completed geodesic dome portfolio tile.
 * Version: 1.0.8
 * Author: Michael James Dempsey
 */
defined('ABSPATH') || exit;
final class Studio_Expo_67 {
 const OPTION='studio_expo67_page';
 public static function admin(){
  if(!current_user_can('manage_options'))return;
  echo '<div class="wrap"><h1>Expo ’67 · Musica Universalis</h1><p>Publish one native Semplice article and connect its completed-dome homepage tile. Documented reconstruction: the base, openings and concourses are approximated. Existing pages are preserved.</p>';
  if(isset($_POST['expo67_publish'])){check_admin_referer('expo67_publish');$r=self::publish();echo is_wp_error($r)?'<div class="notice notice-error"><p>'.esc_html($r->get_error_message()).'</p></div>':'<div class="notice notice-success"><p>Expo ’67 article published; completed dome connected to the homepage grid.</p></div>';}
  $id=(int)get_option(self::OPTION);if($id)echo '<p><a href="'.esc_url(get_permalink($id)).'">View Expo ’67</a> · <a href="'.esc_url(admin_url('post.php?post='.$id.'&action=edit')).'">Edit in Semplice</a></p>';
  echo '<form method="post">';wp_nonce_field('expo67_publish');echo '<button type="submit" class="button button-primary" name="expo67_publish" value="1">Publish Expo ’67 and connect homepage</button></form></div>';
 }
 public static function publish(){
  if(!current_user_can('manage_options')||!defined('SEMPLICE_REV_TABLE'))return new WP_Error('guard','Administrator access and native Semplice storage are required.');
  $id=(int)get_option(self::OPTION);if($id&&get_post_type($id)==='page')return $id;
  if(get_page_by_path('expo-67',OBJECT,'page'))return new WP_Error('conflict','An existing page uses /expo-67. It has been preserved.');
  foreach(array('studio_project_categories','studio_publication_byline','studio_public_facts','studio_reader_footer') as $tag)if(!shortcode_exists($tag))return new WP_Error('dependency','Missing shared article module: '.$tag);
  $content=file_get_contents(__DIR__.'/article-native.json');if(!is_array(json_decode($content,true)))return new WP_Error('invalid','Invalid native article content.');
  $author=get_current_user_id();foreach(get_users(array('fields'=>array('ID','display_name'))) as $u)if($u->display_name==='Michael James Dempsey'){$author=$u->ID;break;}
  $id=wp_insert_post(array('post_type'=>'page','post_status'=>'draft','post_author'=>$author,'post_title'=>'Expo ’67','post_name'=>'expo-67','post_content'=>'','comment_status'=>'closed'),true);if(is_wp_error($id))return $id;
  update_post_meta($id,'_is_semplice',1);update_post_meta($id,'_studio_expo67_owned','1.0.1');update_post_meta($id,'_semplice_content',wp_slash($content));
  update_post_meta($id,'_semplice_post_settings',wp_slash(wp_json_encode(array('meta'=>array('post_title'=>'Expo ’67','permalink'=>'expo-67','navbar'=>'nav_upf415m26','navbar_visibility'=>'true','projectnav_visibility'=>'false'),'seo'=>array('title'=>'Expo ’67 · Musica Universalis','description'=>'Separate particles become lines, triangles and a rotating reconstruction of Fuller and Sadao’s Montreal Biosphere.')))));
  update_post_meta($id,'_semplice_revisions',array('active'=>'latest_version','published'=>'latest_version'));
  update_post_meta($id,'_studio_public_facts',array('note'=>'Musica Universalis · Interactive artwork · Documented reconstruction · 2026'));
  update_post_meta($id,'_studio_classification_profile',wp_slash(wp_json_encode(array('categories'=>array('ai-and-technology','case-studies'),'tags'=>array('particle-animation','interaction-design','musica-universalis','creative-coding')))));
  foreach(array('ai-and-technology','case-studies') as $slug){$t=get_term_by('slug',$slug,'category');if($t)wp_set_object_terms($id,array((int)$t->term_id),'category',true);}
  if(taxonomy_exists('post_tag'))wp_set_object_terms($id,array('Particle animation','Interaction design','Musica Universalis','Creative coding'),'post_tag');
  global $wpdb;$ok=$wpdb->insert(SEMPLICE_REV_TABLE,array('post_id'=>$id,'revision_id'=>'latest_version','revision_title'=>'Latest Version','content'=>$content,'settings'=>'','wp_changes'=>0),array('%d','%s','%s','%s','%s','%d'));
  if(!$ok)return new WP_Error('revision','Revision initialization failed; article retained as a draft.');
  $result=wp_update_post(array('ID'=>$id,'post_status'=>'publish'),true);if(is_wp_error($result))return $result;
  update_option(self::OPTION,(int)$id,false);clean_post_cache($id);return $id;
 }
 public static function scene(){return '<div class="studio-expo67-embed"><iframe src="'.esc_url(plugin_dir_url(__FILE__).'scene/index.html?v=1.0.8').'" title="Expo ’67 — interactive particle construction" allow="fullscreen" allowfullscreen loading="lazy" style="display:block;width:100%;height:clamp(520px,65vw,800px);border:0;background:#030405"></iframe></div>';}
 public static function portfolio($entries,$module){
  $id=(int)get_option(self::OPTION);if(!$id||get_post_status($id)!=='publish')return $entries;$home=false;
  foreach($entries as $entry){if($entry['id']==='page-'.$id)return $entries;if($entry['id']==='project-51388')$home=true;}
  if(!$home)return $entries;
  array_splice($entries,3,0,array(array('id'=>'page-'.$id,'title'=>'Expo ’67','url'=>get_permalink($id),'asset'=>'','fallback'=>'','categories'=>array(array('slug'=>'ai-and-technology','name'=>'AI and technology'),array('slug'=>'case-studies','name'=>'Case studies')),'tags'=>array(array('slug'=>'particle-animation','name'=>'Particle animation'),array('slug'=>'interaction-design','name'=>'Interaction design'),array('slug'=>'musica-universalis','name'=>'Musica Universalis')))));return $entries;
 }
}
add_action('admin_menu',function(){add_management_page('Expo ’67 publication','Expo ’67 publication','manage_options','studio-expo67',array('Studio_Expo_67','admin'));});
add_shortcode('studio_expo67_scene',array('Studio_Expo_67','scene'));
add_filter('studio_tiso_portfolio_entries',array('Studio_Expo_67','portfolio'),26,2);
add_action('wp_enqueue_scripts',function(){if(is_admin()||!get_option(Studio_Expo_67::OPTION))return;wp_enqueue_script('studio-expo67-tiles',plugin_dir_url(__FILE__).'portfolio.js',array(),'1.0.8',true);});
add_filter('script_loader_tag',function($tag,$handle){return $handle==='studio-expo67-tiles'?str_replace('<script ','<script data-expo67-page="'.esc_attr((int)get_option(Studio_Expo_67::OPTION)).'" ',$tag):$tag;},10,2);

function studio_expo67_scroll_instructions($html) {
 return str_replace(
  array('Scroll or pinch to zoom.', 'Expo 67', 'EXPO 67'),
  array('Pinch to zoom. Use the scroll wheel to move through the article.', 'Expo ’67', 'EXPO ’67'),
  $html
 );
}
add_action('template_redirect', static function () {
 if (!is_preview() && get_queried_object_id() && get_queried_object_id() === (int) get_option(Studio_Expo_67::OPTION)) {
  ob_start('studio_expo67_scroll_instructions');
 }
});
add_filter('rest_request_after_callbacks', static function ($response, $handler, $request) {
 $id = (int) get_option(Studio_Expo_67::OPTION);
 if (!$id || $request->get_route() !== '/semplice/v1/frontend/posts/' . $id || !($response instanceof WP_HTTP_Response)) return $response;
 $data = $response->get_data();
 if (isset($data['content']['html']) && is_string($data['content']['html'])) {
  $data['content']['html'] = studio_expo67_scroll_instructions($data['content']['html']);
  $response->set_data($data);
 }
 return $response;
}, 110, 3);
