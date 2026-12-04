<?php
/**
 * Plugin Name: Studio Landscape / Fieldnotes 1035
 * Description: Native Semplice landscape article, responsive particle scene, and one homepage portfolio entry.
 * Version: 1.2.9
 * Author: Michael James Dempsey
 */
defined('ABSPATH') || exit;
require_once __DIR__.'/case-study-release.php';
final class Studio_Landscape_Project {
 const VERSION='1.2.9';
 const OPTION='studio_landscape_page';
 public static function menu(){add_management_page('Landscape publication','Landscape publication','manage_options','studio-landscape',array(__CLASS__,'admin'));}
 public static function admin(){if(!current_user_can('manage_options'))return;echo '<div class="wrap"><h1>Leic Aimhréidh · Artwork v1.0 · Publication v1.2.9</h1><p>Creates one native Semplice article Page with the live widescreen artwork and connects its homepage portfolio entry. Existing pages and subsequent article edits are preserved.</p>';
 if(isset($_POST['landscape_publish'])){check_admin_referer('landscape_publish');$r=self::publish();if(is_wp_error($r))echo '<div class="notice notice-error"><p>'.esc_html($r->get_error_message()).'</p></div>';else echo '<div class="notice notice-success"><p>Landscape article published; homepage entry connected.</p></div>';}
 if(isset($_POST['landscape_name_release'])){check_admin_referer('landscape_name_release');$named=self::apply_artwork_name();if(is_wp_error($named))echo '<div class="notice notice-error"><p>'.esc_html($named->get_error_message()).'</p></div>';else echo '<div class="notice notice-success"><p>Leic Aimhréidh artwork edition 1.0 named and published.</p></div>'; }
 if(isset($_POST['landscape_case_release'])){check_admin_referer('landscape_case_release');$result=studio_landscape_apply_case_release();if(is_wp_error($result))echo '<div class="notice notice-error"><p>'.esc_html($result->get_error_message()).'</p></div>';else echo '<div class="notice notice-success"><p>Fieldnotes v1.1.0 published with the standard native case-study template and moonlight artwork.</p></div>';}
 $id=(int)get_option(self::OPTION);if($id)echo '<p><a href="'.esc_url(get_permalink($id)).'">View landscape article</a> · <a href="'.esc_url(admin_url('post.php?post='.$id.'&action=edit')).'">Edit in Semplice</a></p>';
 if($id){echo '<form method="post">';wp_nonce_field('landscape_name_release');echo '<button type="submit" class="button button-primary" name="landscape_name_release" value="1">Apply Leic Aimhréidh artwork title v1.0</button><p>Updates the owned article heading, page title, SEO title and homepage portfolio label; saves a backup before publication.</p></form>';}
 if($id){echo '<p>Case-study release: '.esc_html(get_post_meta($id,'_studio_landscape_release',true) ?: 'Previous article layout').'</p><form method="post">';wp_nonce_field('landscape_case_release');echo '<button type="submit" class="button button-primary" name="landscape_case_release" value="1">Apply v1.1.0 case study and moonlight release</button><p>Uses the shared category, byline, facts and reader-footer modules. Saves the previous article before changing the published native revision.</p></form><hr>';}
 echo '<form method="post">';wp_nonce_field('landscape_publish');echo '<button type="submit" class="button button-primary" name="landscape_publish" value="1">Publish landscape article and connect homepage</button></form></div>';}
 private static function publish(){if(!defined('SEMPLICE_REV_TABLE'))return new WP_Error('no_semplice','Native Semplice revision storage is unavailable.');$id=(int)get_option(self::OPTION);if($id&&get_post_type($id)==='page')return $id;
 $slug='fieldnotes-1035';$existing=get_page_by_path($slug,OBJECT,'page');if($existing)return new WP_Error('conflict','An existing Page uses this address and has been preserved.');
 $content=file_get_contents(__DIR__.'/article-native.json');if(!json_decode($content,true))return new WP_Error('invalid','Invalid native Page content.');
 $author=get_current_user_id();foreach(get_users(array('fields'=>array('ID','display_name'))) as $u)if($u->display_name==='Michael James Dempsey'){$author=$u->ID;break;}
 $title='Leic Aimhréidh (Lackavrea; rugged rock-slab) v1.0';$id=wp_insert_post(array('post_type'=>'page','post_status'=>'draft','post_author'=>$author,'post_title'=>$title,'post_name'=>$slug,'post_content'=>'','comment_status'=>'closed'),true);if(is_wp_error($id))return $id;
 update_post_meta($id,'_is_semplice',1);update_post_meta($id,'_studio_landscape_owned','1.0.0');update_post_meta($id,'_semplice_content',wp_slash($content));
 update_post_meta($id,'_semplice_post_settings',wp_slash(wp_json_encode(array('meta'=>array('post_title'=>$title,'permalink'=>$slug,'navbar'=>'nav_upf415m26','navbar_visibility'=>'true','projectnav_visibility'=>'false'),'seo'=>array('title'=>$title,'description'=>'A Galway-inspired particle landscape, with Cassiopeia, moving clouds and a lunar orb adapted from Musica Universalis.')))));
 update_post_meta($id,'_semplice_revisions',array('active'=>'latest_version','published'=>'latest_version'));
 global $wpdb;$ok=$wpdb->insert(SEMPLICE_REV_TABLE,array('post_id'=>$id,'revision_id'=>'latest_version','revision_title'=>'Latest Version','content'=>$content,'settings'=>'','wp_changes'=>0),array('%d','%s','%s','%s','%s','%d'));if(!$ok)return new WP_Error('revision_write','Revision initialization failed; article retained as draft.');
 $published=wp_update_post(array('ID'=>$id,'post_status'=>'publish'),true);if(is_wp_error($published))return $published;update_option(self::OPTION,(int)$id,false);clean_post_cache($id);return $id;}
 public static function scene(){static $n=0;$id='landscape-frame-'.(++$n);$url=plugin_dir_url(__FILE__).'scene/scene.html?v=1.2.9';return '<div class="studio-landscape-embed"><iframe id="'.esc_attr($id).'" src="'.esc_url($url).'" title="Leic Aimhréidh — living particle landscape" allow="fullscreen" allowfullscreen loading="lazy" style="display:block;width:100%;aspect-ratio:16/9;border:0;background:#080808"></iframe><p style="text-align:center;margin-top:16px"><button type="button" onclick="this.parentElement.previousElementSibling.requestFullscreen()" style="font:inherit;cursor:pointer;background:transparent;border:1px solid currentColor;padding:8px 16px">View full screen</button></p></div>';}
 public static function apply_artwork_name(){
 if(!current_user_can('manage_options')||!defined('SEMPLICE_REV_TABLE'))return new WP_Error('guard','Administrator access and native Semplice storage are required.');
 $id=(int)get_option(self::OPTION);$post=get_post($id);
 if(!$post||$post->post_type!=='page'||$post->post_name!=='fieldnotes-1035'||!get_post_meta($id,'_studio_landscape_owned',true)||!current_user_can('edit_post',$id))return new WP_Error('ownership','The owned Fieldnotes article was not found.');
 $revisions=get_post_meta($id,'_semplice_revisions',true);if(($revisions['active']??'')!=='latest_version'||($revisions['published']??'')!=='latest_version')return new WP_Error('revision','A different Semplice revision is active; no changes were made.');
 global $wpdb;$row=$wpdb->get_row($wpdb->prepare('SELECT ID,content FROM '.SEMPLICE_REV_TABLE.' WHERE post_id=%d AND revision_id=%s',$id,'latest_version'));
 $before=get_post_meta($id,'_semplice_content',true);if(!$row||json_decode($row->content,true)!==json_decode($before,true))return new WP_Error('concurrent','The live Semplice revision differs from its published content; no changes were made.');
 $data=json_decode($before,true);if(!is_array($data))return new WP_Error('invalid','The live Semplice content is not valid JSON.');
 $old='<h1 data-font="inter_bold">Fieldnotes / 1035</h1>';$new='<h1 data-font="inter_bold">Leic Aimhréidh</h1>';$found=false;
 $walk=function(&$value)use(&$walk,$old,$new,&$found){if(is_array($value)){foreach($value as &$item)$walk($item);return;}if(!is_string($value))return;if(str_contains($value,$old)){$value=str_replace($old,$new,$value);$found=true;} $value=str_replace('Current release: Particle Landscape Generator v0.2.0 · Fieldnotes publication v1.1.0 · 2 November 2026.','Artwork edition: Leic Aimhréidh (Lackavrea; rugged rock-slab) v1.0 · Published scene: Studio Landscape v1.2.1 · Generator: v0.2.0.',$value);};$walk($data);
 if(!$found&&!str_contains($before,$new))return new WP_Error('content','The expected article heading was not found; nothing was changed.');
 $settingsRaw=get_post_meta($id,'_semplice_post_settings',true);$settings=json_decode($settingsRaw,true);if(!is_array($settings))$settings=array();$title='Leic Aimhréidh (Lackavrea; rugged rock-slab) v1.0';if(isset($settings['meta']['post_title']))$settings['meta']['post_title']=$title;if(isset($settings['seo']['title']))$settings['seo']['title']=$title;
 $backupKey='_studio_landscape_before_leic_aimhreidh_1_0';if(!get_post_meta($id,$backupKey,true)){ $backup=array('content'=>$before,'revision_content'=>$row->content,'post_title'=>$post->post_title,'settings'=>$settingsRaw,'revision_id'=>(int)$row->ID);if(!add_post_meta($id,$backupKey,wp_slash(wp_json_encode($backup)),true))return new WP_Error('backup','The article backup could not be saved; no changes were made.');}
 $after=wp_json_encode($data,JSON_UNESCAPED_UNICODE);$written=$wpdb->update(SEMPLICE_REV_TABLE,array('content'=>$after),array('ID'=>$row->ID,'content'=>$row->content),array('%s'),array('%d','%s'));if($written!==1)return new WP_Error('concurrent','The Semplice revision changed during publication.');
 update_post_meta($id,'_semplice_content',wp_slash($after));update_post_meta($id,'_semplice_post_settings',wp_slash(wp_json_encode($settings,JSON_UNESCAPED_UNICODE)));update_post_meta($id,'_studio_artwork_edition','1.0');
 $updated=wp_update_post(array('ID'=>$id,'post_title'=>$title,'post_modified'=>current_time('mysql'),'post_modified_gmt'=>current_time('mysql',true)),true);if(is_wp_error($updated))return $updated;clean_post_cache($id);return true;
 }
 public static function update_framing_copy(){
 if(!current_user_can('manage_options')||get_option('studio_landscape_crop_copy_1'))return;
 $id=(int)get_option(self::OPTION);if(!$id||!get_post_meta($id,'_studio_landscape_owned',true)||!defined('SEMPLICE_REV_TABLE'))return;
 $revisions=get_post_meta($id,'_semplice_revisions',true);if(($revisions['published']??'')!=='latest_version'||($revisions['active']??'')!=='latest_version')return;
 $change=json_decode(file_get_contents(__DIR__.'/framing-copy-migration.json'),true);$content=get_post_meta($id,'_semplice_content',true);$data=json_decode($content,true);if(!is_array($data))return;
 $count=0;$replace=function(&$value)use($change,&$count){if(is_string($value))$value=str_replace($change['from'],$change['to'],$value,$n);else $n=0;$count+=$n;};array_walk_recursive($data,$replace);
 if(!$count){update_option('studio_landscape_crop_copy_1',1,false);return;}
 global $wpdb;$row=$wpdb->get_row($wpdb->prepare('SELECT ID,content FROM '.SEMPLICE_REV_TABLE.' WHERE post_id=%d AND revision_id=%s',$id,'latest_version'));if(!$row)return;
 $revision=json_decode($row->content,true);if(!is_array($revision))return;array_walk_recursive($revision,$replace);
 if(!get_post_meta($id,'_studio_landscape_before_crop_description',true))update_post_meta($id,'_studio_landscape_before_crop_description',wp_slash($content));
 $ok=$wpdb->update(SEMPLICE_REV_TABLE,array('content'=>wp_json_encode($revision)),array('ID'=>$row->ID),array('%s'),array('%d'));if($ok===false)return;
 update_post_meta($id,'_semplice_content',wp_slash(wp_json_encode($data)));update_option('studio_landscape_crop_copy_1',1,false);clean_post_cache($id);
 }
 public static function portfolio($entries,$module){$id=(int)get_option(self::OPTION);if(!$id||get_post_status($id)!=='publish')return $entries;$home=false;foreach($entries as $i=>$entry){if($entry['id']==='page-'.$id){$entries[$i]['title']='Leic Aimhréidh (Lackavrea; rugged rock-slab) v1.0';$entries[$i]['url']=get_permalink($id);return $entries;}if($entry['id']==='project-51388')$home=true;}if(!$home)return $entries;
 $entry=array('id'=>'page-'.$id,'title'=>'Leic Aimhréidh (Lackavrea; rugged rock-slab) v1.0','url'=>get_permalink($id),'asset'=>'','fallback'=>'','categories'=>array(array('slug'=>'ai-and-technology','name'=>'AI and technology'),array('slug'=>'case-studies','name'=>'Case studies')),'tags'=>array(array('slug'=>'particle-animation','name'=>'Particle animation'),array('slug'=>'interaction-design','name'=>'Interaction design'),array('slug'=>'musica-universalis','name'=>'Musica Universalis')));array_splice($entries,3,0,array($entry));return $entries;}
}
add_action('admin_menu',array('Studio_Landscape_Project','menu'));add_shortcode('studio_landscape_scene',array('Studio_Landscape_Project','scene'));add_filter('studio_tiso_portfolio_entries',array('Studio_Landscape_Project','portfolio'),25,2);

add_action('admin_init',array('Studio_Landscape_Project','update_framing_copy'));

// Keep the homepage tile independently animated without changing the scene or grid.
add_action('wp_enqueue_scripts',function(){
 if(is_admin())return;
 $id=(int)get_option(Studio_Landscape_Project::OPTION);if(!$id)return;
 wp_enqueue_script('studio-landscape-portfolio-moon',plugin_dir_url(__FILE__).'portfolio-moon.js',array(),Studio_Landscape_Project::VERSION,true);
});
add_filter('script_loader_tag',function($tag,$handle){
 if($handle!=='studio-landscape-portfolio-moon')return $tag;
 return str_replace('<script ', '<script data-page-id="'.esc_attr((int)get_option(Studio_Landscape_Project::OPTION)).'" ', $tag);
},10,2);

add_action('wp_enqueue_scripts', static function () {
 if (wp_parse_url(home_url(), PHP_URL_HOST) !== 'expo.emgrafica.com' || is_preview()) return;
 $base = plugin_dir_url(__FILE__) . 'scene/';
 wp_enqueue_style('studio-landscape-audio', $base . 'landscape-audio.css', array(), Studio_Landscape_Project::VERSION);
 wp_enqueue_script('studio-landscape-audio', $base . 'landscape-audio.js', array(), Studio_Landscape_Project::VERSION, true);
});
