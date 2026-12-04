(function($){
'use strict';
$(function(){
 const ids=document.getElementById('ssc-artwork-ids'),count=document.getElementById('ssc-artwork-count');if(!ids)return;
 let frame;
 $('#ssc-choose-artwork').on('click',function(){
  if(!frame){frame=wp.media({title:'Choose player artwork',library:{type:'image'},button:{text:'Use selected artwork'},multiple:true});
   frame.on('open',function(){const selected=frame.state().get('selection');selected.reset();ids.value.split(',').filter(Boolean).forEach(id=>selected.add(wp.media.attachment(Number(id))));});
   frame.on('select',function(){const selected=frame.state().get('selection').toJSON();ids.value=selected.map(item=>item.id).join(',');count.textContent=selected.length+' images selected';});
  }frame.open();
 });
 $('#ssc-clear-artwork').on('click',function(){ids.value='';count.textContent='0 images selected';});
});
})(jQuery);
