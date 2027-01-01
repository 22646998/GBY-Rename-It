function ensureRename(ok,message){if(!ok)throw Error(message)}
function initialRule(){
 return {mode:'name',scope:'selected',pattern:'%*-%N',start:1,pad:2,sort:'list',query:'',value:'',matchCase:false,whole:false}
}
function ruleValues(data){
 var d=initialRule();
 ensureRename(data&&['name','find'].indexOf(data.mode)>=0,'请选择操作方式');
 ensureRename(['selected','frames','pageFrames','page'].indexOf(data.scope)>=0&&(data.scope!=='page'||data.mode==='find'),'请确认操作范围');
 d.mode=data.mode;d.scope=data.scope;
 if(d.mode==='name'){
  ensureRename(typeof data.pattern==='string'&&data.pattern.trim(),'请输入名称或插入命名规则');
  d.pattern=data.pattern;
  d.start=Number(data.start);d.pad=Number(data.pad);
  ensureRename(String(data.start).trim()&&d.start>=0&&d.start<=99999999&&Math.floor(d.start)===d.start,'起始编号请输入非负整数，最多八位');
  ensureRename(d.pad>=1&&d.pad<=8&&Math.floor(d.pad)===d.pad,'请设置编号位数');
  ensureRename(['list','x','y'].indexOf(data.sort)>=0,'请选择排列顺序');d.sort=data.sort
 }else{
  ensureRename(typeof data.query==='string'&&data.query.length&&typeof data.value==='string','请输入要查找的文字');
  d.query=data.query;d.value=data.value;d.matchCase=data.matchCase===true;d.whole=data.whole===true
 }
 ensureRename(Math.max(d.pattern.length,d.query.length,d.value.length)<=512,'输入内容过长，请缩短至 512 个字符以内');
 return d
}
function seqNumber(n,width){
 var s=String(n);while(s.length<width)s='0'+s;return s
}
function seqLetter(n){
 var s='';n=Math.max(1,n);
 while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)}
 return s
}
function stackOrder(a,b){
 var x=a.order,y=b.order;
 for(var i=0;i<Math.min(x.length,y.length);i++){if(x[i]!==y[i])return y[i]-x[i]}
 return x.length-y.length
}
function ruleTokenPattern(){return /%ch%|%ls%|%[%*NnAwhops]/g}
function plannedNames(rows,raw){
 var cfg=ruleValues(raw),eligible=rows.filter(function(l){return !l.locked}),count=eligible.length;
 var skipped=rows.length-count,blank=0,changed=[],seen=Object.create(null),duplicates=0;
 var expr=null;
 if(cfg.mode==='find'){
  var escaped=cfg.query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  expr=new RegExp(cfg.whole?'^'+escaped+'$':escaped,cfg.matchCase?'g':'gi')
 }
 eligible.sort(function(a,b){
  if(cfg.sort==='x')return a.x-b.x||a.y-b.y||stackOrder(a,b);
  if(cfg.sort==='y')return a.y-b.y||a.x-b.x||stackOrder(a,b);
  return stackOrder(a,b)
 });
 eligible.forEach(function(l,i){
  var next;
  if(expr)next=l.name.replace(expr,function(){return cfg.value});
  else{
   var fields={'%*':l.name,'%N':seqNumber(cfg.start+i,cfg.pad),'%n':seqNumber(cfg.start+count-1-i,cfg.pad),'%A':seqLetter(Math.max(1,cfg.start)+i),'%w':l.w,'%h':l.h,'%o':l.parent,'%p':l.page,'%ch%':l.child,'%s':l.symbol,'%ls%':l.style,'%%':'%'};
   next=cfg.pattern.replace(ruleTokenPattern(),function(t){return fields[t]==null?'':String(fields[t])})
  }
  if(next===l.name)return;
  if(!next.trim()){blank++;return}
  ensureRename(next.length<=4096,'生成的名称过长，请缩短命名规则');
  if(seen[next])duplicates++;seen[next]=true;
  changed.push({id:l.id,before:l.name,after:next})
 });
 return {changes:changed,skipped:skipped,blank:blank,duplicates:duplicates}
}
var sk=require('sketch/dom'),ui=require('sketch/ui'),prefs=require('sketch/settings');
var sessionKey='local.gby.sketch.rename.shelf',historyKey='recentRules.v1';
function readHistory(){
 try{var a=prefs.settingForKey(historyKey);if(Array.isArray(a))return a.slice(0,10).map(ruleValues)}catch(e){}
 return []
}
function keepRule(raw){
 var cfg=ruleValues(raw),key=JSON.stringify(cfg);
 var history=readHistory().filter(function(r){return JSON.stringify(r)!==key});
 history.unshift(cfg);prefs.setSettingForKey(historyKey,history.slice(0,10))
}
function kindFrame(l){return !!(l&&(l.isFrame||l.type==='Artboard'||l.type==='SymbolMaster'))}
function ancestry(layer){
 var l=layer,frame=null,path=[],locked=false;
 while(l&&l.type!=='Page'){
  if(kindFrame(l))frame=l;
  if(l.locked)locked=true;
  path.unshift(Number(l.index)||0);l=l.parent
 }
 return {frame:frame,order:path,locked:locked}
}
function targets(doc,scope){
 var list=[],seen=Object.create(null);
 function take(l){if(l&&!seen[l.id]){list.push(l);seen[l.id]=true}}
 function walk(parent){
  parent.layers.forEach(function(l){
   take(l);if(l.type==='Group'||l.type==='Artboard'||l.type==='SymbolMaster')walk(l)
  })
 }
 if(scope==='page'){walk(doc.selectedPage)}
 else if(scope==='pageFrames')doc.selectedPage.layers.forEach(function(l){if(kindFrame(l))take(l)});
 else if(scope==='frames')doc.selectedLayers.layers.forEach(function(l){take(ancestry(l).frame)});
 else doc.selectedLayers.layers.forEach(take);
 return list
}
function optionalLabel(fn){try{var value=fn();return value?String(value):''}catch(e){return ''}}
function infoForRename(l,page,findOnly){
 var a=ancestry(l),data={id:l.id,name:String(l.name),locked:a.locked,order:a.order};
 if(findOnly)return data;
 var frame=l.frame,rect=new sk.Rectangle(frame),parent=l.parent;
 try{if(parent&&parent.type!=='Page')rect=rect.changeBasis({from:parent})||rect}catch(ignore){}
 data.x=Number(rect.x);data.y=Number(rect.y);
 data.w=Math.round(frame.width*100)/100;data.h=Math.round(frame.height*100)/100;
 data.parent=parent?parent.name:'';data.page=page.name;
 data.child=optionalLabel(function(){var children=l.layers;return children&&children.length&&children[children.length-1].name});
 data.symbol=optionalLabel(function(){if(l.type==='SymbolMaster')return l.name;if(l.type==='SymbolInstance'){var master=l.master;return master&&master.name}return ''});
 data.style=optionalLabel(function(){var style=l.sharedStyle;return style&&style.name});
 return data
}
function renameSnapshot(doc,scope,mode){
 ensureRename(doc,'请先打开 Sketch 文档');
 var page=doc.selectedPage,items=targets(doc,scope),byId=Object.create(null);
 var rows=items.map(function(l){byId[l.id]=l;return infoForRename(l,page,mode==='find')});
 return {rows:rows,layers:byId,token:JSON.stringify([doc.id,page.id,scope,mode,rows])}
}
function applyRenaming(doc,raw,previous){
 var cfg=ruleValues(raw),now=renameSnapshot(doc,cfg.scope,cfg.mode);
 ensureRename(now.token===previous,'图层或选区已变化，请核对新预览后再操作');
 var edits=plannedNames(now.rows,cfg).changes;
 ensureRename(edits.length,'当前没有需要改名的图层');
 var ctrl=doc.sketchObject.windowControllers().firstObject();
 var undo=doc.sketchObject.undoManager()||(ctrl&&ctrl.window()&&ctrl.window().undoManager());
 var touched=[];
 if(undo)undo.beginUndoGrouping();
 try{
  edits.forEach(function(item){
   var l=now.layers[item.id];
   ensureRename(l&&l.name===item.before&&!l.locked,'图层已变化，请刷新预览');
   touched.push({node:l,name:l.name,fixed:l.nameIsFixed});
   l.name=item.after;
   ensureRename(l.name===item.after,'有图层无法改名，已取消本次操作')
  });
  if(undo)undo.setActionName(cfg.mode==='name'?'批量重命名':'查找替换名称')
 }catch(e){
  for(var j=touched.length-1;j>=0;j--){
   var t=touched[j];t.node.name=t.name;t.node.nameIsFixed=t.fixed
  }
  throw e
 }finally{if(undo)undo.endUndoGrouping()}
 return edits.length
}
// The last expanded GBY panel owns the wide slot. No panel opens a peer.
var ownerKey='local.gby.sidebar.active.v1';
var peerKey='local.iconshelf.sketch.shelf2';
var isoKey='local.gby.sketch.projection25d.shelf';
var chartKey='local.gby.sketch.chart.shelf';
var splitKey='local.gby.sketch.splitshape.shelf';
var railKey='local.pluginshelf.sketch.panel';
// All GBY panels occupy the same slot. Only the visible frame is limited by
// the current Sketch window. The rail and collapsed tabs never supply a width.
var gbyWidthKey='local.gby.sidebar.preferredWidth.v2';
var gbyPreferredWidth=248;
function gbyClampWidth(n){
 return Math.max(248,Math.min(1000,Math.round(n)))
}
function gbyStoreWidth(dict,width){
 dict.setObject_forKey(NSString.stringWithString(String(width)),gbyWidthKey);
 try{NSUserDefaults.standardUserDefaults().setInteger_forKey(width,gbyWidthKey)}catch(ignore){}
}
function gbyReadWidth(dict){
 var n=Number(dict.objectForKey(gbyWidthKey));
 if(!(n>=248&&n<=1000)){
  try{n=Number(NSUserDefaults.standardUserDefaults().integerForKey(gbyWidthKey))}catch(ignore){}
  if(!(n>=248&&n<=1000)){
   // Migrate once, before changing ownership, preferring the open panel.
   var active=String(dict.objectForKey(ownerKey));
   var view=gbySessions.indexOf(active)>=0?dict.objectForKey(active):null;
   n=view?Number(view.frame().size.width):0;
   if(!(n>=248)){
    try{n=Number(require('sketch/settings').settingForKey('gbyWidth.v1'))}catch(ignore){}
   }
   n=isFinite(n)&&n>0?gbyClampWidth(n):248;
   gbyStoreWidth(dict,n);
  }else{
   dict.setObject_forKey(NSString.stringWithString(String(n)),gbyWidthKey);
  }
 }
 gbyPreferredWidth=gbyClampWidth(n);
}
var gbySessions=["local.iconshelf.sketch.shelf2", "local.gby.sketch.projection25d.shelf", "local.gby.sketch.chart.shelf", "local.gby.sketch.splitshape.shelf", "local.gby.sketch.rename.shelf", "local.gby.sketch.line.shelf", "local.gby.sketch.cloud.shelf", "local.gby.sketch.bar.shelf", "local.gby.sketch.heat.shelf", "local.gby.sketch.thiings.shelf", "local.gby.sketch.chinalogo.shelf", "local.gby.sketch.jelly.shelf"];
function notifyPanels(dict){
  gbySessions.concat(railKey).forEach(function(key){
    if(key===sessionKey)return;
    var view=dict.objectForKey(key);
    if(view&&view.respondsToSelector('evaluateJavaScript:completionHandler:')){
      view.evaluateJavaScript_completionHandler('window.gbyLayoutSync && window.gbyLayoutSync()',null)
    }
  })
}
function setSlot(dict,expanded){
  if(expanded)gbyReadWidth(dict);
  if(expanded)dict.setObject_forKey(NSString.stringWithString(sessionKey),ownerKey);
  else if(String(dict.objectForKey(ownerKey))===sessionKey)dict.removeObjectForKey(ownerKey);
  notifyPanels(dict)
}
// Use the AppKit window and the visible split panes only. Never change a
// divider, Sketch's view constraints, or the size of a document view.
function activeHost(){
  var ctrl=NSDocumentController.sharedDocumentController();
  var doc=ctrl.currentDocument(),docs=ctrl.documents();
  if(!doc&&docs.count()===1)doc=docs.firstObject();
  if(!doc){
    var app=NSApplication.sharedApplication(),ordered=app.orderedWindows();
    for(var j=0;j<ordered.count();j++){
      var candidate=ordered.objectAtIndex(j);
      if(!candidate.isVisible()||!candidate.windowController())continue;
      var source=candidate.windowController().document();
      if(source&&docs.containsObject(source))return candidate;
    }
  }
  if(!doc)return null;
  var ctrls=doc.windowControllers();
  var main=NSApplication.sharedApplication().mainWindow(),visible=null;
  for(var i=0;i<ctrls.count();i++){
    var w=ctrls.objectAtIndex(i).window();
    if(w && w.isVisible()){
      if(main && w.windowNumber()===main.windowNumber())return w;
      if(!visible)visible=w;
    }
  }
  return visible;
}
// The same split can report [sidebar, canvas, inspector] or
// [sidebar, inspector, canvas]. Never infer geometry from subview indices.
function gbyCanvas(root){
  var bounds=root.bounds(),left=Number(bounds.origin.x),right=left+Number(bounds.size.width);
  function box(view){
    var f=view.convertRect_toView(view.bounds(),root);
    var x=Number(f.origin.x),width=Number(f.size.width);
    if(width<15 || x+width<=left || x>=right)return null;
    return {left:Math.max(left,x),right:Math.min(right,x+width)};
  }
  try{
    var host=root.window(),doc=host.windowController().document();
    var view=doc&&doc.contentDrawView();
    if(view&&view.window()&&view.window().isEqual(host)&&!view.isHidden()){
      var canvas=box(view);
      if(canvas)return canvas;
    }
  }catch(ignore){}
  // A document may still be attaching its drawing view during tab switches.
  var subs=root.subviews();
  for(var i=0;i<subs.count();i++){
    var split=subs.objectAtIndex(i);
    if(!split.isKindOfClass(NSSplitView.class())||!split.isVertical()||split.isHidden())continue;
    var items=split.subviews(),visible=[];
    for(var j=0;j<items.count();j++){
      var item=items.objectAtIndex(j);
      if(item.isHidden()||split.isSubviewCollapsed(item))continue;
      var rect=box(item);
      if(rect)visible.push(rect);
    }
    visible.sort(function(a,b){return a.left-b.left});
    if(visible.length===3)return visible[1];
    if(visible.length===2){
      var first=visible[0],last=visible[1];
      return first.right-first.left>last.right-last.left?first:last;
    }
    if(visible.length===1)return visible[0];
  }
  return {left:left,right:right-Math.min(262,(right-left)*.29)};
}

function shelfFrame(root,mini){
  var b=root.bounds(),canvas=gbyCanvas(root),edge=canvas.right,canvasLeft=canvas.left;
  var top=50,dock=NSThread.mainThread().threadDictionary(),rail=dock.objectForKey(railKey);
  var mounted=gbySessions.filter(function(k){return !!dock.objectForKey(k)});
  var room=Math.floor(edge-canvasLeft)-((rail||mounted.length>1)?44:0);
  if(mini){
    var active=String(dock.objectForKey(ownerKey));
    var other=mounted.indexOf(active)>=0?dock.objectForKey(active):null;
    if(other&&other.window()&&other.window().isEqual(root.window()))edge-=Math.max(248,Math.round(other.frame().size.width));
    var tabs=mounted.filter(function(k){return k!==active});
    top+=50*Math.max(0,tabs.indexOf(sessionKey));
    var handleY=b.origin.y+(root.isFlipped()?top:b.size.height-top-44);
    return NSMakeRect(Math.floor(edge-44),Math.round(handleY),44,44);
  }
  var width=gbyClampWidth(Math.min(gbyPreferredWidth,room));
  var y=b.origin.y+(root.isFlipped()?top:0);
  return NSMakeRect(Math.floor(edge-width),Math.round(y),width,Math.max(100,Math.floor(b.size.height-top)));
}
// Paint only the strip behind Sketch's own top controls. The two existing
// panes keep their positions, and the native toolbar stays above the strip.
function backdropHost(root,rect){
  var subs=root.subviews(),point=rect.origin.x+rect.size.width/2;
  var pane=null;
  for(var i=0;i<subs.count();i++){
    var split=subs.objectAtIndex(i);
    if(!split.isKindOfClass(NSSplitView.class())||!split.isVertical()||split.isHidden())continue;
    var sections=split.subviews();
    for(var j=0;j<sections.count();j++){
      var part=sections.objectAtIndex(j),frame=part.convertRect_toView(part.bounds(),root);
      if(!part.isHidden() && frame.origin.x<point && point<frame.origin.x+frame.size.width){pane=part;break}
    }
    break;
  }
  for(var depth=0;pane&&depth<6;depth++){
    var kids=pane.subviews(),base=null,sz=pane.bounds().size;
    for(var k=0;k<kids.count();k++){
      var child=kids.objectAtIndex(k);
      if(child.isHidden()||child.frame().size.width<sz.width*.94||child.frame().size.height<sz.height*.94)continue;
      if(base)return base;
      base=child;
    }
    pane=base;
  }
  return null;
}
// Ask the owning view to release its timers, native handles and layout slot.
// A second close, or closing a folded panel, must never toggle another tool.
function onClose(context){
  var view=NSThread.mainThread().threadDictionary().objectForKey(sessionKey);
  if(!view)return;
  view.evaluateJavaScript_completionHandler("window.webkit.messageHandlers.renameView.postMessage(JSON.stringify({op:'close'}))",null);
}
function onRun(context){openRename(context,null,null)}
function onFrames(context){openRename(context,'name','frames')}
function onFind(context){openRename(context,'find','selected')}
function openRename(context,requestedMode,requestedScope){
  var dict=NSThread.mainThread().threadDictionary(),old=dict.objectForKey(sessionKey);
  if(old){
    var action=requestedMode?'window.chooseRename('+JSON.stringify(requestedMode)+','+JSON.stringify(requestedScope)+')':'window.toggleRename && window.toggleRename()';
    old.evaluateJavaScript_completionHandler(action,null);return
  }
  var hostWindow=activeHost();
  if(!hostWindow){ui.message('请先打开一个 Sketch 文档');return}
  gbyReadWidth(dict);
  var fiber=require('sketch/async').createFiber();
  var web,bridge,ctl,timer=null,dead=false,busy=false,lastKey=null,ready=false;
  var hostNum=null,prevBox='',mini=false,misses=0,nextPreview=0;
  var cap=null,capEdge=null,capKey='',night=false;
  function dropCap(){
    if(capEdge)capEdge.removeFromSuperview();
    if(cap)cap.removeFromSuperview();
    cap=null;capEdge=null;capKey='';
  }
  function paintStrip(back,frame,color){
    var box=NSBox.alloc().initWithFrame(frame);
    box.setTitlePosition(0);box.setBoxType(4);box.setBorderWidth(0);
    box.setCornerRadius(0);box.setTransparent(false);
    box.setFillColor(color);
    box.setAutoresizingMask(back.isFlipped()?33:9);
    back.addSubview(box);
    box.setFrame(frame);
    return box;
  }
  function updateCap(root,rect,token){
    if(mini){dropCap();return}
    var key=String(root.window().windowNumber())+':'+token+':'+String(night);
    if(cap&&capEdge&&capEdge.window()&&capKey===key&&cap.window()&&cap.window().isEqual(root.window()))return;
    try{
      var back=backdropHost(root,rect);
      if(back&&cap&&capEdge&&cap.superview()&&cap.superview().isEqual(back)&&capKey.split(':').pop()===String(night)){
        var bb=root.bounds(),yy=bb.origin.y+(root.isFlipped()?0:bb.size.height-50);
        cap.setFrame(back.convertRect_fromView(NSMakeRect(rect.origin.x,yy,rect.size.width,50),root));
        capEdge.setFrame(back.convertRect_fromView(NSMakeRect(rect.origin.x,yy,1,50),root));
        capKey=key;return
      }
      dropCap();
      if(!back)return;
      var b=root.bounds(),y=b.origin.y+(root.isFlipped()?0:b.size.height-50);
      var strip=NSMakeRect(rect.origin.x,y,rect.size.width,50);
      var mapped=back.convertRect_fromView(strip,root);
      var tone=night?NSColor.colorWithSRGBRed_green_blue_alpha(35/255,36/255,41/255,1):NSColor.whiteColor();
      cap=paintStrip(back,mapped,tone);
      // Continue the WebView's 1 pt --edge border under the toolbar.
      var line=night?NSColor.colorWithSRGBRed_green_blue_alpha(55/255,57/255,64/255,1):NSColor.colorWithSRGBRed_green_blue_alpha(237/255,237/255,237/255,1);
      capEdge=paintStrip(back,back.convertRect_fromView(NSMakeRect(strip.origin.x,strip.origin.y,1,strip.size.height),root),line);
      capKey=key;
    }catch(ignore){dropCap()}
  }

  function evalPanel(js){if(!dead&&web)web.evaluateJavaScript_completionHandler(js,null)}
  function clean(){
    if(dead)return;
    dead=true;dropCap();
    if(timer!==null){clearInterval(timer);timer=null}
    try{if(ctl)ctl.removeScriptMessageHandlerForName('renameView')}catch(ignore){}
    if(web){web.stopLoading();web.removeFromSuperview()}
    if(dict.objectForKey(sessionKey)){
      dict.removeObjectForKey(sessionKey);setSlot(dict,false)
    }
  }
  function finish(){if(dead)return;clean();setTimeout(function(){fiber.cleanup()},20)}
  var scope=requestedScope||'selected',mode=requestedMode||'name',snapshotKey=null,revision=0;
  var lastPage='',firstLoad=true;
  function update(force){
    if(dead||mini||!ready||busy)return;
    var doc=sk.getSelectedDocument(),page=doc&&doc.selectedPage;
    var pageKey=page?doc.id+'|'+page.id:'';
    if(pageKey!==lastPage){lastPage=pageKey;force=true}
    if((scope==='page'||scope==='pageFrames')&&!force)return;
    var snap,key,err='';
    try{snap=renameSnapshot(doc,scope,mode);key=snap.token}
    catch(e){err=String(e.message||'无法读取图层');key='error/'+scope+'/'+mode+'/'+err}
    if(!force&&key===lastKey)return;
    lastKey=key;snapshotKey=err?null:key;
    var state={mode:mode,scope:scope,revision:++revision,rows:snap?snap.rows:[],error:err};
    evalPanel('window.receiveNames('+JSON.stringify(state)+','+(firstLoad?JSON.stringify(readHistory()):'null')+')');
    firstLoad=false
  }
  // The AppKit backing surface extends beyond the rounded HTML button.
  // Mask its two left corners (minX/minY and minX/maxY) only when folded.
  var clipped=false;
  function clipHandle(){
    if(mini===clipped)return;
    var layer=web.layer();
    if(!layer||!layer.respondsToSelector('setMaskedCorners:'))return;
    layer.setMaskedCorners(mini?5:15);
    layer.setCornerRadius(mini?11:0);
    layer.setMasksToBounds(mini);
    clipped=mini;
  }
  function gbyResize(data){
    if(mini||!web||!web.window()||String(dict.objectForKey(ownerKey))!==sessionKey)return;
    if(typeof data.width!=='number'||!isFinite(data.width))return;
    var requested=gbyClampWidth(data.width);
    if(requested!==gbyPreferredWidth){
      gbyPreferredWidth=requested;
      attach(web.window());
    }
    if(data.commit===true){
      gbyStoreWidth(dict,gbyPreferredWidth);
      notifyPanels(dict);
    }
  }
  function gbyTrackRail(rect,host){
    if(mini||String(dict.objectForKey(ownerKey))!==sessionKey)return;
    var rail=dict.objectForKey(railKey);
    if(!rail||!rail.superview()||!rail.superview().isEqual(host.contentView()))return;
    var f=rail.frame(),x=rect.origin.x-f.size.width;
    if(Number(f.origin.x)!==x)rail.setFrameOrigin(NSMakePoint(x,f.origin.y));
  }
  function attach(host){
    var folded=String(dict.objectForKey(ownerKey))!==sessionKey;
    if(mini!==folded){
      mini=folded;
      nextPreview=0;
      if(ready)evalPanel('window.syncRename('+String(mini)+')');
    }
    var root=host.contentView(),rect=shelfFrame(root,mini);
    var token=String(NSStringFromRect(rect)),num=host.windowNumber();
    updateCap(root,rect,token);
    if(hostNum!==num || !web.superview() || !web.superview().isEqual(root)){
      web.removeFromSuperview();
      web.setAutoresizingMask(mini?(root.isFlipped()?33:9):17);
      web.setFrame(rect);
      root.addSubview(web);
      hostNum=num;
      prevBox=token;
    }else if(prevBox!==token || String(NSStringFromRect(web.frame()))!==token){
      web.setAutoresizingMask(mini?(root.isFlipped()?33:9):17);
      web.setFrame(rect);prevBox=token;
    }
    if(!mini)gbyTrackRail(rect,host);
    clipHandle();
  }

  function follow(){
    if(dead)return;
    try{
      var host=activeHost();
      if(!host){
        if(++misses>=5&&NSDocumentController.sharedDocumentController().documents().count()===0)finish();
        return;
      }
      attach(host);misses=0;
      if(!mini&&Date.now()>=nextPreview){
        nextPreview=Date.now()+((mode==="find"||scope==="page"||scope==="pageFrames")?850:560);
        update(false)
      }
    }catch(e){if(++misses>6)finish()}
  }
  function receive(body){
    if(dead||busy)return;
    var data=JSON.parse(String(body));
    if(data.op==='close'){finish();return}
    if(data.op==='ready'||data.op==='appearance'){
      night=!!data.night;
      if(data.op==='ready')ready=true;
      if(web.window())attach(web.window());
      if(data.op==='ready'){evalPanel('window.syncRename('+String(mini)+')');update(true)}
      return
    }
    if(data.op==='gbyWidth'){gbyResize(data);return}
    if(data.op==='syncDock'){follow();return}
    if(data.op==='shrink'){
      setSlot(dict,!data.value);
      follow();return
    }
    if(mini||String(dict.objectForKey(ownerKey))!==sessionKey)return;
    if(data.op==='scope'){
      if(['selected','frames','pageFrames','page'].indexOf(data.scope)<0||['name','find'].indexOf(data.mode)<0)return;
      mode=data.mode;scope=data.scope;update(true);return
    }
    if(data.op==='clear'){prefs.setSettingForKey(historyKey,[]);return}
    if(data.op!=='apply')return;
    busy=true;
    try{
      ensureRename(data.revision===revision&&snapshotKey&&mode===data.cfg.mode&&scope===data.cfg.scope,'图层已变化，请核对预览');
      var n=applyRenaming(sk.getSelectedDocument(),data.cfg,snapshotKey);
      var msg='已修改 '+n+' 个名称，可按 ⌘Z 撤销。';
      try{keepRule(data.cfg)}catch(ignore){msg='改名完成，但未保存历史记录。'}
      busy=false;update(true);
      evalPanel('window.renameDone(true,'+JSON.stringify(msg)+','+JSON.stringify(readHistory())+')')
    }catch(e){
      busy=false;update(true);
      evalPanel('window.renameDone(false,'+JSON.stringify(String(e.message||'未完成改名'))+')')
    }
  }
  try{
    var url=context.plugin.urlForResourceNamed('panel.html');
    if(!url)throw Error('找不到侧栏文件');
    var transferKey=sessionKey+'.widthUpgrade.v1';
    var retained=dict.objectForKey(transferKey);
    if(retained&&(!retained.isKindOfClass(WKWebView.class())||!retained.URL()||!retained.URL().isEqual(url)))retained=null;
    if(retained)night=String(retained.effectiveAppearance().name()).indexOf('Dark')!==-1;
    var conf=retained?retained.configuration():WKWebViewConfiguration.alloc().init();
    ctl=conf.userContentController();
    var ident='GBYRenameDock'+String(NSUUID.UUID().UUIDString()).split('-').join('');
    var factory=MOClassDescription.allocateDescriptionForClassWithName_superclass(ident,NSObject);
    factory.addInstanceMethodWithSelector_function('userContentController:didReceiveScriptMessage:',function(c,msg){
      if(!dead&&msg.frameInfo().isMainFrame())receive(msg.body())
    });
    factory.registerClass();
    bridge=NSClassFromString(ident).new();
    ctl.addScriptMessageHandler_name(bridge,'renameView');
    web=retained||WKWebView.alloc().initWithFrame_configuration(shelfFrame(hostWindow.contentView(),false),conf);
    dict.setObject_forKey(web,sessionKey);setSlot(dict,true);
    fiber.onCleanup(function(){if(!dead)clean()});
    attach(hostWindow);timer=setInterval(follow,250);
    if(retained){
      dict.removeObjectForKey(transferKey);
      ready=true;
      var html=String(NSString.stringWithContentsOfURL_encoding_error(url,4,null));
      var addon=html.split('<!--GBY-WIDTH-START-->')[1].split('<!--GBY-WIDTH-END-->')[0];
      addon=addon.slice(addon.indexOf('>')+1,addon.lastIndexOf('<'));
      web.evaluateJavaScript_completionHandler(addon+'\nwindow.syncRename(false);',null);
    }else web.loadFileURL_allowingReadAccessToURL(url,url.URLByDeletingLastPathComponent());
  }catch(e){clean();ui.alert('无法打开 GBY-Rename It',String(e));fiber.cleanup()}
}
