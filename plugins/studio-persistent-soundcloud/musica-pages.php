<?php
/** Native Semplice Pages and the portfolio entry for MU. */
defined('ABSPATH') || exit;
final class Studio_Musica_Pages {
 const VERSION='1.18.4';
 public static function menu(){add_management_page('Musica Universalis publication','Musica Universalis Pages','manage_options','studio-musica-pages',array(__CLASS__,'admin'));}
 public static function admin(){if(!current_user_can('manage_options'))return;echo '<div class="wrap"><h1>Musica Universalis v'.esc_html(self::VERSION).'</h1><p>Publish the standalone experience and its native Semplice case-study Page. Add one homepage portfolio entry. Existing content and subsequent page edits are preserved.</p>';
 if(isset($_POST['mu_publish'])){check_admin_referer('mu_publish');$r=self::publish();if(is_wp_error($r))echo '<div class="notice notice-error"><p>'.esc_html($r->get_error_message()).'</p></div>';else echo '<div class="notice notice-success"><p>Musica Universalis experience and case-study Pages published; homepage entry connected.</p></div>';}
 $ids=get_option('studio_musica_pages',array());foreach($ids as $key=>$id)echo '<p>'.esc_html($key).' · Page '.(int)$id.' · <a href="'.esc_url(get_permalink($id)).'">View Page</a> · <a href="'.esc_url(admin_url('post.php?post='.$id.'&action=edit')).'">Edit in Semplice</a></p>';
 echo '<form method="post">';wp_nonce_field('mu_publish');echo '<button type="submit" class="button button-primary" name="mu_publish" value="1">Publish Musica Universalis Pages and connect homepage</button></form></div>';}
 private static function publish(){
 if(!defined('SEMPLICE_REV_TABLE'))return new WP_Error('no_semplice','Native Semplice revision storage is unavailable.');
 $ids=get_option('studio_musica_pages',array());
 foreach(array('experience'=>array('musica-universalis','Musica Universalis'),'case-study'=>array('musica-universalis-case-study','Musica Universalis — Persistent audio and visual experience')) as $key=>$definition){
 if(!empty($ids[$key])&&get_post_type($ids[$key])==='page')continue;
 list($slug,$title)=$definition;$existing=get_page_by_path($slug,OBJECT,'page');if($existing&&!get_post_meta($existing->ID,'_studio_mu_owned',true))return new WP_Error('conflict','An existing '.$slug.' Page is not owned by MU and was preserved.');
 $content=file_get_contents(__DIR__.'/content/'.$key.'-native.json');if(!json_decode($content,true))return new WP_Error('invalid','Invalid native Page content.');
 $id=$existing?$existing->ID:wp_insert_post(array('post_type'=>'page','post_status'=>'publish','post_title'=>$title,'post_name'=>$slug,'post_content'=>'','comment_status'=>'closed'),true);if(is_wp_error($id))return $id;
 update_post_meta($id,'_is_semplice',1);update_post_meta($id,'_studio_mu_owned',self::VERSION);update_post_meta($id,'_semplice_content',wp_slash($content));
 update_post_meta($id,'_semplice_post_settings',wp_slash(wp_json_encode(array('meta'=>array('post_title'=>$title,'permalink'=>$slug,'navbar'=>'nav_upf415m26','navbar_visibility'=>$key==='experience'?'false':'true','projectnav_visibility'=>'false'),'seo'=>array('title'=>$title)))));
 update_post_meta($id,'_semplice_revisions',array('active'=>'latest_version','published'=>'latest_version'));
 global $wpdb;$rows=$wpdb->get_results($wpdb->prepare('SELECT ID,content,revision_id FROM '.SEMPLICE_REV_TABLE.' WHERE post_id=%d',$id));if($wpdb->last_error)return new WP_Error('revision_read','Native revision read failed.');
 if(!$rows){$ok=$wpdb->insert(SEMPLICE_REV_TABLE,array('post_id'=>$id,'revision_id'=>'latest_version','revision_title'=>'Latest Version','content'=>$content,'settings'=>'','wp_changes'=>0),array('%d','%s','%s','%s','%s','%d'));if(!$ok)return new WP_Error('revision_write','Native revision initialization failed.');}
 clean_post_cache($id);$ids[$key]=(int)$id;update_option('studio_musica_pages',$ids,false);
 }return $ids;
 }
 public static function portfolio($entries,$module){$ids=get_option('studio_musica_pages',array());if(empty($ids['case-study']))return $entries;$is_home=false;foreach($entries as $entry){if($entry['id']==='page-'.$ids['case-study'])return $entries;if($entry['id']==='project-51388')$is_home=true;}if(!$is_home)return $entries;
 $entry=array('id'=>'page-'.$ids['case-study'],'title'=>'Musica Universalis — Audio and visual experience','url'=>get_permalink($ids['case-study']),'asset'=>'','fallback'=>plugin_dir_url(__FILE__).'assets/mu-mark.svg',
 'particlePreview'=>array('src'=>plugin_dir_url(__FILE__).'cassiopeia/index.html?view=beta-card&ver='.filemtime(__DIR__.'/cassiopeia/index.html'),'title'=>'Beta (Universe) · Cinnyris'),
 'categories'=>array(array('slug'=>'ai-and-technology','name'=>'AI and technology')),'tags'=>array(array('slug'=>'musica-universalis','name'=>'Musica Universalis'),array('slug'=>'prototyping','name'=>'Prototyping'),array('slug'=>'generative-ai','name'=>'Generative AI'),array('slug'=>'interaction-design','name'=>'Interaction design')));array_splice($entries,2,0,array($entry));return $entries;}
}
add_action('admin_menu',array('Studio_Musica_Pages','menu'));add_filter('studio_tiso_portfolio_entries',array('Studio_Musica_Pages','portfolio'),20,2);
