(function () {
  "use strict";
  var KEY = "arsipgrokbot-pinterest-theme";
  var html = document.documentElement;
  var current = document.currentScript;
  var base = current ? new URL("../", current.src) : new URL("./", location.href);
  var theme = "light";
  var queued = false;
  var generated = document.createElement("style");
  generated.id = "pinterest-generated";
  var sheets = null;
  var inlineRules = [];
  var inlineCache = new Map();
  var inlineState = new WeakMap();
  var FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif';
  var COVER = '[class*="bk-cover"],[class*="fv-cover"],[class*="bp-cover"],.bk-dcover,.fv-dcover,.bp-dcover,.bk-spine,.fv-spine,.bk-shine,.fv-shine,.bk-ct,.fv-ct,.bk-ca,.fv-ca,.bk-cg,.fv-cg,.fv-ribbon,.cm-coverart,.bk-popthumb,.bk-pthumb';
  var COVER_SEL = /\.(?:(?:bk|fv|bp)-(?:cover|dcover|spine|shine|ct|ca|cg|ribbon|popthumb|pthumb)(?![\w-])|cm-coverart(?![\w-]))/;

  function read() {
    try { return localStorage.getItem(KEY) === "dark" ? "dark" : "light"; }
    catch (e) { return theme; }
  }
  function svg(paths) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }
  var moon = svg('<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z"/>');
  var sun = svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
  var searchIcon = svg('<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>');

  function apply(value) {
    theme = value === "dark" ? "dark" : "light";
    html.setAttribute("data-pin-theme", theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = theme === "dark" ? "#111111" : "#FFFFFF";
    var btn = document.getElementById("pin-toggle");
    if (btn) {
      var label = theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap";
      btn.innerHTML = (theme === "dark" ? sun : moon) + '<span>' + (theme === "dark" ? "Terang" : "Gelap") + '</span>';
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
      btn.setAttribute("aria-pressed", String(theme === "dark"));
    }
  }
  apply(read());
  document.head.appendChild(generated);

  function split(s, commas) {
    var out = [], depth = 0, start = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === "(" || c === "[") depth++;
      if (c === ")" || c === "]") depth--;
      if (depth !== 0) continue;
      if (commas ? c === "," : /[\s>+~]/.test(c)) {
        var part = s.slice(start, i).trim();
        if (part) out.push(part);
        start = i + 1;
      }
    }
    var tail = s.slice(start).trim();
    if (tail) out.push(tail);
    return out;
  }
  function scope(s) {
    return split(s, true).map(function (x) {
      if (/^html\b/.test(x)) return "html[data-pin-theme]" + x.slice(4);
      if (/^:root\b/.test(x)) return "html[data-pin-theme]" + x.slice(5);
      return "html[data-pin-theme] " + x;
    }).join(",");
  }

  var parser = document.createElement("canvas").getContext("2d");
  var colorCache = new Map();
  function parseColor(v) {
    if (!v) return null;
    v = v.trim().toLowerCase();
    if (colorCache.has(v)) return colorCache.get(v);
    var result = null;
    if (v === "transparent") result = [0,0,0,0];
    else if (v === "white") result = [255,255,255,1];
    else if (v === "black") result = [0,0,0,1];
    else {
      var m = v.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/);
      if (m) result = [+m[1],+m[2],+m[3],m[4] === undefined ? 1 : +m[4]];
      else if ((m = v.match(/^#([0-9a-f]{3,8})$/))) {
        var h = m[1];
        if (h.length === 3 || h.length === 4) h = h.split("").map(function(c){return c+c;}).join("");
        result = [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16),h.length === 8 ? parseInt(h.slice(6,8),16)/255 : 1];
      } else if (/^[a-z]+$/.test(v) && !/^(inherit|initial|unset|currentcolor|revert|none)$/.test(v) && parser) {
        parser.fillStyle = "#010203";
        parser.fillStyle = v;
        var out = parser.fillStyle;
        if (out !== "#010203" || v === "#010203") result = parseColor(out);
      }
    }
    colorCache.set(v,result);
    return result;
  }
  function light(c) { return (0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255; }
  function V(n) { return "var(--pin-" + n + ")"; }

  function colors(st, sel, el) {
    var d = [];
    function add(p,v) { d.push(p + ":" + v + " !important"); }
    var one = split(sel,true);
    var last = one.length ? split(one[one.length-1],false).pop() || "" : "";
    if (el) last = el.tagName.toLowerCase() + "." + (typeof el.className === "string" ? el.className.replace(/\s+/g,".") : "");
    var bg = st.getPropertyValue("background-color");
    var bi = st.getPropertyValue("background-image");
    var color = st.getPropertyValue("color");
    var bc = parseColor(bg), cc = parseColor(color);
    var gradient = !!bi && bi !== "none" && /gradient/.test(bi);
    var hasBg = gradient || (bg && bg !== "transparent" && bg !== "none" && (!bc || bc[3] > 0));
    var root = /-(?:root)(?![\w-])/.test(last) || /^\.jq$/.test(last) && false;
    var hero = /-(?:hero|banner)(?![\w-])/.test(last);
    var pseudo = /::?(?:before|after)/.test(last);
    var active = /(?:\.cur|\.on|\.active)(?![\w-])|\[aria-(?:pressed|selected)=["']?true/.test(last);
    if (el && !active) active = el.matches('.cur,.on,[aria-pressed="true"],[aria-selected="true"]');
    var isTile = /-(?:tile|card|popitem|mark)(?![\w-])/.test(last);
    if (isTile) active = false;
    var interactive = el ? /^(A|BUTTON)$/.test(el.tagName) : false;
    var buttonName = /-(?:open|open2|more|close|close2|btn|go|next|sgo|golink|lgo|shelfgo)(?![\w-])/.test(last);
    var whiteText = cc && light(cc) > .78 && cc[3] > .7;
    var darkBg = (bc && bc[3] > .5 && light(bc)<.65) || (bg && /var\(--acc|var\(--accent/.test(bg)) || gradient;
    var primary = false;
    var newBg = null;

    if (sel.indexOf("data-grok-adapt") !== -1) {
      if (/adapt-bg/.test(sel)) add("background-color",V(/subtle/.test(sel)?"subtle":"bg"));
      if (/adapt-ink/.test(sel)) add("color",V(/primary/.test(sel)?"text":"muted"));
      if (/adapt-border/.test(sel)) add("border-color",V("border"));
      ["fill","stroke"].forEach(function(p){
        if (sel.indexOf("adapt-"+p)!==-1) add(p,V(/paper/.test(sel)?"card":/primary/.test(sel)?"text":"muted"));
      });
      return d;
    }

    if (root) {
      add("background",V("bg"));
      add("color",V("text"));
      ["--bg","--ink","--card","--muted"].forEach(function(p){
        if(st.getPropertyValue(p)) add(p,V(p==="--bg"?"bg":p==="--ink"?"text":p==="--card"?"card":"muted"));
      });
      newBg="bg";
    } else if (pseudo && /-(?:hero|banner)(?![\w-])::/.test(last)) {
      add("display","none");
      return d;
    } else if (hero && !pseudo) {
      add("background",V("bg"));
      newBg="bg";
    } else if (active && hasBg) {
      add("background",V("active"));
      newBg="active";
    } else if (hasBg) {
      if (pseudo && /::?before|::?after/.test(last) && bc && bc[3] < .5 && !gradient) {
        add("background-color",V("chip"));
      } else if (whiteText && darkBg && (interactive || buttonName) && !/badge|rankno|tocn|num/.test(last)) {
        primary=true;
        add("background",V("red"));
        newBg="red";
      } else if (/-(?:tag|tags|badge|badges|chip|clear|num|tocn|rankno|b-[\w-]+|fbtn|tool|reset)(?![\w-])/.test(last) || /badge|\.b-/.test(last)) {
        add("background",V("chip")); newBg="chip";
      } else if ((el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) || /-(?:input|searchbox|select)(?![\w-])/.test(last) || /(?:^|\s)(?:input|select|textarea)/.test(last)) {
        add("background",V("chip")); newBg="chip";
      } else if (el && /^(IMG)$/.test(el.tagName)) {
        // Preserve image backgrounds.
      } else if (el && !el.childElementCount && !el.textContent.trim() && st.position === "absolute") {
        add("background", "transparent");
      } else {
        if (bc && bc[3] > 0 && bc[3] < .25 && !gradient) {
          add("background",V("subtle")); newBg="subtle";
        } else if (gradient) {
          add("background",V(/-(?:head)(?![\w-])/.test(last)?"card":"card")); newBg="card";
        } else if (bc && (bc[0] < 248 || bc[1] < 248 || bc[2] < 248)) {
          add("background",V(light(bc)>.7?"subtle":"chip")); newBg=light(bc)>.7?"subtle":"chip";
        } else {
          add("background",V("card")); newBg="card";
        }
      }
    } else if (bg === "transparent" || (bc && bc[3]===0)) {
      // Keep transparent surfaces transparent.
    }

    if (newBg === "active") add("color",V("on-active"));
    else if (primary) add("color","#FFFFFF");
    else if (color) {
      if (color === "inherit" || color === "currentcolor") add("color",color);
      else if (color !== "transparent") {
        var ancestorActive = one.some(function(s){
          var parts=split(s,false);
          return parts.slice(0,-1).some(function(p){return /(?:\.cur|\.active)(?![\w-])|navitem.*\.on/.test(p);});
        });
        if (ancestorActive) add("color",V("on-active"));
        else {
          var mutedName = /-(?:sub|d|desc|note|muted|count|tz|dtz|foot|meta|popmeta|help|au|en|hint|range|flabel|hdesc|ld|o|credit|date|chev)(?![\w-])|(?:^|\s)small(?![\w-])|placeholder/.test(last);
          var mutedColor = cc && cc[3] < .85;
          if (cc && !mutedColor && light(cc)>.32 && light(cc)<.68 && Math.max(cc[0],cc[1],cc[2])-Math.min(cc[0],cc[1],cc[2])<45) mutedColor=true;
          if (/-(?:kicker)(?![\w-])/.test(last)) add("color",V("link"));
          else if (/(?:^|\s|>)a(?:$|[.:#\[])/.test(last) || /\b(?:alink|golink|back)\b/.test(last)) add("color",V("link"));
          else add("color",V(mutedName || mutedColor ? "muted":"text"));
        }
      }
    }

    ["top","right","bottom","left"].forEach(function(side){
      var prop="border-"+side+"-color";
      var val=st.getPropertyValue(prop);
      var style=st.getPropertyValue("border-"+side+"-style");
      var width=st.getPropertyValue("border-"+side+"-width");
      var parsed=parseColor(val);
      if (val && val!=="currentcolor" && val!=="transparent" && !(parsed && parsed[3]===0)) {
        add(prop,V(newBg==="active"?"active":newBg==="red"?"red":"border"));
      }
      if (style && style!=="none" && style!=="hidden" && width && parseFloat(width)>1 && !hero) {
        add("border-"+side+"-width","1px");
      }
    });

    var shadow=st.getPropertyValue("box-shadow");
    if(shadow && shadow!=="none" && !pseudo) add("box-shadow","none");
    ["fill","stroke"].forEach(function(p){
      var v=st.getPropertyValue(p), c=parseColor(v);
      if(c && c[3]>0) add(p,V(light(c)>.8?"card":light(c)>.4?"muted":"text"));
    });
    var custom=/-(?:[\w-]+)/.test(sel);
    var family=st.getPropertyValue("font-family");
    if(custom && family && !/mono|courier|consolas/i.test(family) && !(el && /^(PRE|CODE)$/.test(el.tagName))) add("font-family",FONT);
    if(st.getPropertyValue("text-shadow") && st.getPropertyValue("text-shadow")!=="none") add("text-shadow","none");
    return d;
  }

  function convert(rule) {
    var sel=rule.selectorText;
    if(!sel) return "";
    var selectors=split(sel,true).filter(function(s){return !COVER_SEL.test(s);});
    if(!selectors.length)return "";
    return selectors.map(function(s){
      if (/^(?:html|body)(?:$|[.:#\[])/.test(s) && !/#root/.test(s)) {
        var basic=[];
        if(rule.style.getPropertyValue("background")||rule.style.getPropertyValue("background-color"))basic.push("background:"+V("bg")+" !important");
        if(rule.style.getPropertyValue("color"))basic.push("color:"+V("text")+" !important");
        return basic.length?scope(s)+"{"+basic.join(";")+"}":"";
      }
      var ds=colors(rule.style,s,null);
      return ds.length?scope(s)+"{"+ds.join(";")+"}":"";
    }).filter(Boolean).join("\n");
  }

  function scanInline(node) {
    if(!node || node.nodeType!==1)return false;
    var changed=false;
    var root=document.getElementById("root");
    if(!root)return false;
    function visit(el){
      if(el.closest("#pin-header"))return;
      if(!el.hasAttribute("style")) {
        if(el.hasAttribute("data-pin-inline")){el.removeAttribute("data-pin-inline");inlineState.delete(el);changed=true;}
        return;
      }
      var value=el.getAttribute("style");
      if(inlineState.get(el)===value)return;
      inlineState.set(el,value);
      if(el.closest(COVER) || el.tagName==="IMG" || el.closest("svg") || el.tagName==="svg")return;
      if(!/color|background|border|shadow|gradient|fill|stroke/i.test(value)) {
        el.removeAttribute("data-pin-inline");
        return;
      }
      var tmp=document.createElement("span");
      tmp.setAttribute("style",value);
      var ds=colors(tmp.style,"",el);
      if(el===root || el.parentElement===root) {
        ds=ds.filter(function(x){return !/^background|^color/.test(x);});
        ds.push("background-color:"+V("bg")+" !important","color:"+V("text")+" !important");
      }
      var radius=parseFloat(tmp.style.borderRadius);
      if(radius>=10 && tmp.style.borderRadius.indexOf("%")===-1 && radius<100) {
        if(/^(A|BUTTON|INPUT|SELECT)$/.test(el.tagName)) {
          if(el.tagName!=="A" || radius>=18) ds.push("border-radius:999px !important");
          else ds.push("border-radius:16px !important");
        } else ds.push("border-radius:16px !important");
      }
      if(!ds.length){el.removeAttribute("data-pin-inline");return;}
      var text=ds.join(";");
      if(!inlineCache.has(text)){
        var id=String(inlineRules.length);
        inlineCache.set(text,id);
        inlineRules.push('html[data-pin-theme] #root [data-pin-inline="'+id+'"]{'+text+"}");
      }
      el.setAttribute("data-pin-inline",inlineCache.get(text));
      changed=true;
    }
    if(root.contains(node))visit(node);
    var list=node.querySelectorAll("[style],[data-pin-inline]");
    for(var i=0;i<list.length;i++)if(root.contains(list[i]))visit(list[i]);
    return changed;
  }

  var baseCSS="";
  function readRules(sh) {
    try { return sh.cssRules; }
    catch(e) {
      var owner=sh.ownerNode;
      if(owner && owner.tagName==="STYLE" && window.CSSStyleSheet) {
        try {var tmp=new CSSStyleSheet();tmp.replaceSync(owner.textContent);return tmp.cssRules;}catch(_){}
      }
      return [];
    }
  }
  var movingManual=false;
  function fallbackSheets(link) {
    generated.textContent=baseCSS+"\n"+inlineRules.join("\n");
    if(sheets) {
      document.adoptedStyleSheets=Array.from(document.adoptedStyleSheets).filter(function(sh){return sheets.indexOf(sh)===-1;});
      sheets=null;
    }
    // Local file pages may deny access to an external stylesheet's CSS rules.
    // Keep generated and manual styles last, preserving their cascade order.
    if(document.body && link) {
      var parent=document.body;
      if(link.parentNode!==parent || parent.lastElementChild!==link || link.previousElementSibling!==generated) {
        movingManual=true;
        parent.appendChild(generated);
        parent.appendChild(link);
        movingManual=false;
      }
    }
  }
  function writeSheets() {
    var link=document.getElementById("pinterest-theme");
    if(location.protocol==="file:") {
      fallbackSheets(link);
      return;
    }
    if(window.CSSStyleSheet && "replaceSync" in CSSStyleSheet.prototype && "adoptedStyleSheets" in document) {
      if(!sheets)sheets=[new CSSStyleSheet(),new CSSStyleSheet(),new CSSStyleSheet()];
      sheets[0].replaceSync(baseCSS);
      sheets[1].replaceSync(inlineRules.join("\n"));
      if(link && link.sheet) {
        try {
          sheets[2].replaceSync(Array.from(link.sheet.cssRules).map(function(r){return r.cssText;}).join("\n"));
        } catch(e) {
          fallbackSheets(link);
          return;
        }
      }
      document.adoptedStyleSheets=Array.from(document.adoptedStyleSheets).filter(function(sh){return sheets.indexOf(sh)===-1;}).concat(sheets);
    } else {
      fallbackSheets(link);
    }
  }
  function rebuild() {
    queued=false;
    var out=[];
    function walk(rules) {
      for(var i=0;i<rules.length;i++){
        var r=rules[i];
        if(r.selectorText && r.style){
          var c=convert(r);if(c)out.push(c);
        }else if(r.cssRules && (r.conditionText!==undefined || r.media)){
          var start=out.length;
          walk(r.cssRules);
          var inner=out.splice(start);
          if(inner.length)out.push(r.cssText.slice(0,r.cssText.indexOf("{"))+"{"+inner.join("\n")+"}");
        }
      }
    }
    for(var i=0;i<document.styleSheets.length;i++){
      var sh=document.styleSheets[i],owner=sh.ownerNode;
      if(owner===generated || (owner && owner.id && owner.id.indexOf("pinterest-")===0))continue;
      walk(readRules(sh));
    }
    baseCSS=out.join("\n");
    scanInline(document.getElementById("root"));
    writeSheets();
  }
  function schedule(){
    if(!queued){queued=true;requestAnimationFrame(rebuild);}
  }

  function localInput(){
    var list=document.querySelectorAll('#root input[type="search"], #root input[type="text"], #root input:not([type])');
    for(var i=0;i<list.length;i++){
      if(!list[i].disabled && list[i].getClientRects().length)return list[i];
    }
    return null;
  }
  function setValue(input,value){
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,value);
    input.dispatchEvent(new Event("input",{bubbles:true}));
  }

  function relativePage(){
    var path=location.pathname;
    if(path.indexOf(base.pathname)===0)return path.slice(base.pathname.length);
    return "";
  }
  function url(path){return new URL(path,base).href;}

  function mount(){
    var rel=relativePage();
    var isHome=!rel || rel==="index.html";
    var links=[
      ["index.html","Semua",isHome],
      ["52shuku/beranda.html","Novel",rel.indexOf("52shuku/")===0 || rel.indexOf("baihe-")===0],
      ["mangago/beranda.html","Manga",rel.indexOf("mangago/")===0 || rel.indexOf("dynasty/")===0],
      ["lyy/sampul.html","Komik",rel.indexOf("lyy/")===0 || rel.indexOf("xinzoruo/")===0],
      ["buku-populer/beranda.html","Buku populer",rel.indexOf("buku-populer/")===0],
      ["indeks/daftar-arsip-saya.html","Indeks",rel.indexOf("indeks/")===0]
    ];
    var header=document.createElement("header");
    header.id="pin-header";
    header.innerHTML=
      '<div class="pin-bar">'+
        '<a class="pin-brand" href="'+url("index.html")+'" aria-label="Arsip Grok Bot — beranda">'+
          '<img src="'+url("favicon.svg?v=pin1")+'" alt="" width="40" height="40"><span>Arsip Grok Bot</span></a>'+
        '<form class="pin-search" role="search" id="pin-form">'+
          '<span class="pin-search-icon">'+searchIcon+'</span>'+
          '<input id="pin-query" type="search" placeholder="Cari" aria-label="Cari di halaman ini" autocomplete="off">'+
          '<button type="submit" aria-label="Cari" title="Cari">'+searchIcon+'</button>'+
        '</form>'+
        '<button type="button" id="pin-toggle" aria-label="Aktifkan mode gelap"></button>'+
        '<nav class="pin-nav" aria-label="Navigasi koleksi">'+
          links.map(function(l){return '<a href="'+url(l[0])+'"'+(l[2]?' class="active" aria-current="page"':'')+'>'+l[1]+'</a>';}).join("")+
        '</nav>'+
      '</div>';
    document.body.insertBefore(header,document.body.firstChild);
    apply(theme);
    document.getElementById("pin-toggle").addEventListener("click",function(){
      var next=theme==="dark"?"light":"dark";
      try{localStorage.setItem(KEY,next);}catch(e){}
      apply(next);
    });

    var query=document.getElementById("pin-query");
    query.addEventListener("input",function(){
      var input=localInput();
      if(input)setValue(input,query.value);
    });
    document.getElementById("pin-form").addEventListener("submit",function(e){
      e.preventDefault();
      var input=localInput();
      if(!input){
        var target=new URL(url("index.html"));
        target.searchParams.set("q",query.value);
        location.href=target.href;
        return;
      }
      setValue(input,query.value);
      query.blur();
      var top=input.getBoundingClientRect().top,hh=header.getBoundingClientRect().height;
      if(top<hh+8 || top>window.innerHeight-80)window.scrollTo({top:Math.max(0,top+window.scrollY-hh-24),behavior:"auto"});
    });
    document.addEventListener("input",function(e){
      if(e.target!==query && e.target===localInput())query.value=e.target.value;
    });
    document.addEventListener("click",function(e){
      if(e.target.closest && e.target.closest(".dp-clear,.gy-clear,.bk-reset,.fv-reset,.fc-reset")){
        setTimeout(function(){var input=localInput();query.value=input?input.value:"";},0);
      }
    });

    function updateSize(){
      html.style.setProperty("--pin-header",Math.ceil(header.getBoundingClientRect().height)+"px");
    }
    updateSize();
    if(window.ResizeObserver)new ResizeObserver(updateSize).observe(header);

    rebuild();
    var inlineQueued=false;
    var observer=new MutationObserver(function(records){
      var restyle=false,inline=false;
      records.forEach(function(r){
        var target=r.target.nodeType===1?r.target:r.target.parentElement;
        if(!target || target===generated || header.contains(target))return;
        if(r.type==="attributes"){
          if(scanInlineElement(target))inline=true;
          return;
        }
        if(target.tagName==="STYLE"){restyle=true;return;}
        [r.addedNodes,r.removedNodes].forEach(function(list,idx){
          for(var i=0;i<list.length;i++){
            var n=list[i];
            if(n===generated || n===header || n.id==="pinterest-theme" || n.nodeType!==1)continue;
            if(n.tagName==="STYLE" || n.tagName==="LINK" || n.querySelector("style"))restyle=true;
            if(idx===0 && document.getElementById("root") && document.getElementById("root").contains(n)){
              if(scanInline(n))inline=true;
            }
          }
        });
      });
      if(restyle)schedule();
      else if(inline && !inlineQueued){
        inlineQueued=true;
        requestAnimationFrame(function(){
          inlineQueued=false;
          if(sheets)sheets[1].replaceSync(inlineRules.join(String.fromCharCode(10)));
          else generated.textContent=baseCSS+String.fromCharCode(10)+inlineRules.join(String.fromCharCode(10));
        });
      }
    });
    function scanInlineElement(el){
      // Re-evaluate only the changed element; descendants keep their own styles.
      inlineState.delete(el);
      var wrapper=el;
      var before=el.getAttribute("data-pin-inline");
      var value=el.getAttribute("style");
      if(el.closest(COVER)||el.tagName==="IMG"||el.closest("svg"))return false;
      if(value===null){el.removeAttribute("data-pin-inline");return before!==null;}
      // Use a lightweight temporary scan by cloning only for style extraction is unnecessary:
      // assign through the shared scanner below.
      return scanOne(wrapper);
    }
    observer.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["style","class"],characterData:false});

    var link=document.getElementById("pinterest-theme");
    if(link)link.addEventListener("load",schedule);

    var params=new URLSearchParams(location.search);
    if(params.has("q")){
      var tries=0;
      var timer=setInterval(function(){
        tries++;
        var input=localInput();
        if(input){
          clearInterval(timer);
          query.value=params.get("q");
          setValue(input,query.value);
        }else if(tries>50)clearInterval(timer);
      },100);
    }
  }

  function scanOne(el){
    var root=document.getElementById("root");
    if(!root || !root.contains(el))return false;
    inlineState.delete(el);
    // Temporarily scanning the element with scanInline would also scan descendants.
    // Restrict to a direct conversion to keep frequent image updates inexpensive.
    var value=el.getAttribute("style");
    if(value===null)return false;
    if(!/color|background|border|shadow|gradient|fill|stroke/i.test(value)){
      var had=el.hasAttribute("data-pin-inline");
      el.removeAttribute("data-pin-inline");
      return had;
    }
    var tmp=document.createElement("span");
    tmp.setAttribute("style",value);
    var ds=colors(tmp.style,"",el);
    if(el===root || el.parentElement===root){
      ds=ds.filter(function(x){return !/^background|^color/.test(x);});
      ds.push("background-color:"+V("bg")+" !important","color:"+V("text")+" !important");
    }
    var radius=parseFloat(tmp.style.borderRadius);
    if(radius>=10 && tmp.style.borderRadius.indexOf("%")===-1 && radius<100){
      ds.push("border-radius:"+((/^(A|BUTTON|INPUT|SELECT)$/.test(el.tagName)&&(el.tagName!=="A"||radius>=18))?"999px":"16px")+" !important");
    }
    inlineState.set(el,value);
    if(!ds.length){el.removeAttribute("data-pin-inline");return false;}
    var text=ds.join(";");
    if(!inlineCache.has(text)){
      var id=String(inlineRules.length);
      inlineCache.set(text,id);
      inlineRules.push('html[data-pin-theme] #root [data-pin-inline="'+id+'"]{'+text+"}");
    }
    el.setAttribute("data-pin-inline",inlineCache.get(text));
    return true;
  }

  window.addEventListener("storage",function(e){if(e.key===KEY || e.key===null)apply(read());});
  window.addEventListener("pageshow",function(){apply(read());});
  window.addEventListener("load",schedule);
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);
  else mount();
})();
