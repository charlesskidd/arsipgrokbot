(function(){
 "use strict";
 var base=new URL("../",document.currentScript.src);
 var GACHA="https://charlesskidd.github.io/baihe-gacha/";
 var CARDS=".bk-detail,.fv-detail,.bp-detail,.fc-detail,.sm-card,.gy-card";
 var lookup=null,loading=false,prose=new Map(),actions=new Map(),timer=null,toastTimer=null;
  function clean(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function str(s) { return typeof s === "string" ? s.trim() : ""; }
  function own(n) {
    var e = n && (n.nodeType === 1 ? n : n.parentElement);
    return !!(e && e.closest(".rd-prose,.rd-actions,#rd-toast"));
  }

  // Buat rentang paragraf tanpa memotong kalimat.
  function ranges(text, synopsis) {
    var out = [];
    var line = /[^\r\n]+/g, lm;
    while ((lm = line.exec(text))) {
      var start = lm.index, end = start + lm[0].length;
      while (start < end && /\s/.test(text[start])) start++;
      while (end > start && /\s/.test(text[end - 1])) end--;
      if (start >= end) continue;
      var t = text.slice(start, end);
      if (t.length <= (synopsis ? 220 : 320)) { out.push([start, end]); continue; }

      var sentences = [], last = 0, m;
      var boundary = /(?:[.!?…]+[”’"'\u00bb」』）)\]]*|[。！？]+[”’」』）)]*)/g;
      while ((m = boundary.exec(t))) {
        var after = m.index + m[0].length;
        var cjk = /^[。！？]/.test(m[0]);
        if (after < t.length && !/\s/.test(t[after]) && !cjk) continue;
        var before = t.slice(0, after);
        if (m[0] === "." && /(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|St|No|vs|hlm|dll|dsb|dst|contoh|cth|[A-Z])\.$/.test(before)) continue;
        if (after > last) {
          sentences.push([last, after]);
          last = after;
        }
      }
      if (last < t.length && t.slice(last).trim()) sentences.push([last, t.length]);
      if (!sentences.length) { out.push([start, end]); continue; }

      var groupStart = -1, groupEnd = -1, count = 0;
      var local = [];
      function flush() {
        if (groupStart >= 0) local.push([groupStart, groupEnd]);
        groupStart = -1; count = 0;
      }
      sentences.forEach(function (s) {
        var a = start + s[0], b = start + s[1];
        while (a < b && /\s/.test(text[a])) a++;
        while (b > a && /\s/.test(text[b - 1])) b--;
        if (a >= b) return;
        if (groupStart < 0) groupStart = a;
        groupEnd = b; count++;
        var len = groupEnd - groupStart;
        if (count >= 3 || (count >= 2 && len >= 180) || len >= 260) flush();
      });
      flush();
      out.push.apply(out, local);
    }
    return out;
  }

  function flatten(el) {
    var text = "", parts = [];
    function walk(node, marks) {
      Array.prototype.forEach.call(node.childNodes, function (n) {
        if (n.nodeType === 3) {
          var v = n.nodeValue || "";
          parts.push({start:text.length,end:text.length+v.length,marks:marks});
          text += v;
        } else if (n.nodeType === 1) {
          if (n.tagName === "BR") text += "\n";
          else walk(n, /^(MARK|STRONG|B|EM|I|U|A|SPAN)$/.test(n.tagName) ? marks.concat([n]) : marks);
        }
      });
    }
    walk(el, []);
    return {text:text,parts:parts};
  }

  function format(el) {
    var syn = !!el.closest('[class$="-syn"],.gy-syn');
    var st = prose.get(el);
    var sig = el.innerHTML;
    if (st && st.sig === sig && st.out.isConnected) {
      if (st.out.hidden !== el.hidden) st.out.hidden = el.hidden;
      return;
    }
    if (!syn && el.closest("a,button,label,summary,nav,footer,select,form,[role=button],pre")) return;
    if (el.querySelector("button,input,select,textarea,img,svg,p,div,ul,ol,table,pre")) {
      if (st) restore(el);
      return;
    }
    var f = flatten(el), text = f.text;
    if (!text.trim()) {
      if (st) restore(el);
      return;
    }
    if (!syn && text.trim().length < 100 && !/\n/.test(text.trim())) {
      if (st) restore(el);
      return;
    }
    var rr = ranges(text, syn);
    var out = st ? st.out : document.createElement("div");
    out.className = "rd-prose" + (syn ? " rd-syn" : " rd-general") + (el.matches(".gy-sub,.fb-sub,.ps-sub,.pk-sub,.ap-sub") ? " rd-sub" : "");
    out.textContent = "";
    rr.forEach(function (r) {
      var p = document.createElement("p");
      f.parts.forEach(function (part) {
        var a = Math.max(r[0], part.start), b = Math.min(r[1], part.end);
        if (a >= b) return;
        var node = document.createTextNode(text.slice(a,b));
        for (var i = part.marks.length - 1; i >= 0; i--) {
          var wrap = part.marks[i].cloneNode(false);
          wrap.removeAttribute("id");
          wrap.appendChild(node);
          node = wrap;
        }
        p.appendChild(node);
      });
      out.appendChild(p);
    });
    out.hidden = !!el.hidden;
    // Biarkan simpul asli tetap di tempatnya agar React dapat memperbaruinya.
    el.classList.add("rd-source");
    el.setAttribute("aria-hidden", "true");
    if (!st || out.parentNode !== el.parentNode || el.nextSibling !== out) el.insertAdjacentElement("afterend", out);
    prose.set(el,{sig:sig,out:out});
  }

  function restore(el) {
    var st = prose.get(el);
    if (st) st.out.remove();
    el.classList.remove("rd-source");
    el.removeAttribute("aria-hidden");
    prose.delete(el);
  }

  function normalize(raw) {
    if(!raw||typeof raw!=="string")return "";
    try{
      var u=new URL(raw,location.href);
      if(!/^https?:$/.test(u.protocol))return "";
      if(/(^|\.)jjwxc\.net$/i.test(u.hostname)){
        var m=u.pathname.match(/\/book2\/(\d+)/i),id=m?m[1]:u.searchParams.get("novelid");
        if(id&&/^\d+$/.test(id))return "https://m.jjwxc.net/book2/"+id;
      }
      return u.href;
    }catch(e){return "";}
  }
  function external(u){
    if(!u)return false;
    try{var x=new URL(u);return x.hostname!==location.hostname&&!/(^|\.)(charlesskidd|benzenbu)\.github\.io$/i.test(x.hostname);}catch(e){return false;}
  }
  function loadLookup(){
    if(loading||lookup)return;
    loading=true;
    fetch(new URL("data/reader-actions.json.gz?v=link20270102",base).href)
    .then(function(r){if(!r.ok)throw new Error("Indeks tidak tersedia");return r.arrayBuffer();})
    .then(function(buf){
      var b=new Uint8Array(buf);
      if(b[0]===31&&b[1]===139)return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
      return new TextDecoder().decode(buf);
    })
    .then(function(t){lookup=JSON.parse(t);schedule();})
    .catch(function(){lookup={urls:{},extra:{}};schedule();});
  }
  function mapped(url){
    if(!lookup||!url)return "";
    var j=url.match(/^https?:\/\/m\.jjwxc\.net\/book2\/(\d+)(?:\/\d+)?$/i);
    if(j)return "jj:"+j[1];
    var m=url.match(/^https?:\/\/(?:www\.)?52shuku\.net\/(.+)$/i);
    if(m){
      var k=m[1].replace(/[?#].*$/,"").replace(/\.html$/,"").replace(/_\d+$/,"");
      if(lookup.urls[k])return "52:"+lookup.urls[k];
    }
    if(lookup.extra&&lookup.extra[url])return "52:"+lookup.extra[url];
    return "";
  }
  function authorQuery(raw){
    var s=clean(raw);
    if(!s||/^(tidak tercatat|penulis tidak tercatat|penulis tidak diketahui|anonim|anonymous|unknown|tanpa nama|-|—|–|\?)$/i.test(s))return "";
    var m=s.match(/[（(]([^()（）]*[\u3400-\u9fff][^()（）]*)[)）]/);
    if(m)return m[1].replace(/\s+/g,"");
    return s;
  }
  function makeLink(label,href,primary){
    var a=document.createElement("a");
    a.className="rd-btn"+(primary?" rd-primary":"");
    a.href=href;a.target="_blank";a.rel="noopener noreferrer";a.textContent=label;
    return a;
  }
  function copy(url){
    function done(ok){
      var t=document.getElementById("rd-toast");
      if(!t){t=document.createElement("div");t.id="rd-toast";t.setAttribute("role","status");document.body.appendChild(t);}
      t.textContent=ok?"Tautan disalin":"Gagal menyalin tautan";t.hidden=false;
      clearTimeout(toastTimer);toastTimer=setTimeout(function(){t.hidden=true;},2000);
    }
    function fallback(){
      var ta=document.createElement("textarea");ta.value=url;ta.setAttribute("readonly","");
      ta.style.cssText="position:fixed;top:0;left:0;width:1px;height:1px;opacity:0";
      document.body.appendChild(ta);
      var ok=false;try{ta.select();ok=document.execCommand("copy");}catch(e){}
      ta.remove();done(ok);
    }
    if(navigator.clipboard&&navigator.clipboard.writeText&&window.isSecureContext!==false)
      navigator.clipboard.writeText(url).then(function(){done(true);},fallback);
    else fallback();
  }

  function enhance(card){
    if(card.tagName==="BUTTON"||card.tagName==="A")return;
    var anchors=Array.prototype.filter.call(card.querySelectorAll("a[href]"),function(a){
      return !a.closest(".rd-actions,.rd-source,[class*=-alink]")&&a.closest(CARDS)===card&&
        external(normalize(a.getAttribute("href")))&&
        !/\/(?:u|users)\/\d+\/?$/.test(a.pathname);
    });
    var primary=anchors.find(function(a){return /(^|\s)[a-z]+-(open|read)(\s|$)/.test(a.className);})||
      anchors.find(function(a){return /(52shuku\.net|jjwxc\.net)$/i.test(new URL(a.href).hostname);})||
      anchors[0];
    var url=primary?normalize(primary.getAttribute("href")):"";
    var st=actions.get(card);
    if(!url)return;
    if(!(st&&st.out.isConnected&&st.sig===url)){
      var out=st&&st.out.isConnected?st.out:document.createElement("div");
      out.className="rd-actions";
      out.textContent="";
      out.appendChild(makeLink(/jjwxc\.net/i.test(url)?"Baca di JJWXC":(/52shuku\.net/i.test(url)?"Baca di 52shuku":"Baca"),url,true));
      var cp=document.createElement("button");cp.type="button";cp.className="rd-btn rd-copy";cp.textContent="Salin Tautan";
      cp.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();copy(url);});
      out.appendChild(cp);
      if(!out.isConnected){
        var box=card.querySelector('[class$="-openrow"],.sm-actions,.gy-actions,.fc-links,.bp-links');
        if(box)box.insertAdjacentElement("afterend",out);
        else{
          var bottom=card.querySelector('[class$="-close2"]');
          if(bottom&&bottom.parentNode)bottom.parentNode.insertBefore(out,bottom);
          else card.appendChild(out);
        }
      }
      actions.set(card,{out:out,sig:url});
    }
    card.querySelectorAll("a[href],button,summary").forEach(function(el){
      if(el.closest(".rd-actions")||el.closest(CARDS)!==card)return;
      var label=clean(el.textContent);
      var aria=clean(el.getAttribute("aria-label"));
      if(el.matches('[class*="-close"],[class*="close2"]')||/^(×|✕|x|tutup)$/i.test(label)||/tutup/i.test(aria))return;
      var isRead=el.tagName==="A"&&(anchors.indexOf(el)>=0||/^(Baca|Buka|Buka Tautan|Buka Sumber|Cari Kembaran|Atlas Penulis|Cek di 52shuku)/i.test(label));
      var isAction=el.tagName!=="A"&&/salin|simpan|tersimpan|mau dibaca|favorit|banding|kembaran|atlas penulis|kocok lagi|cek di 52|sinopsis lengkap|lihat sinopsis|baca selengkapnya|tampilkan selengkapnya/i.test(label+" "+aria);
      if(isRead||isAction){
        if(!el.classList.contains("rd-old"))el.classList.add("rd-old");
      }
      if(isAction&&/sinopsis|baca selengkapnya|tampilkan selengkapnya/i.test(label)){
        var syn=card.querySelector('[class$="-syn"],.gy-syn,.sm-syn');
        if(syn){
          var host=syn.nextElementSibling&&syn.nextElementSibling.classList.contains("rd-prose")?syn.nextElementSibling:syn;
          if(host.dataset.twoExpand!=="1"){
            host.dataset.twoExpand="1";
            host.style.cursor="pointer";
          }
        }
      }
    });
  }
  function scan(){
    timer=null;
    prose.forEach(function(st,el){if(!el.isConnected){st.out.remove();prose.delete(el);}});
    actions.forEach(function(st,card){if(!card.isConnected){st.out.remove();actions.delete(card);}});
    document.querySelectorAll(CARDS).forEach(function(card){
      try{enhance(card);}catch(e){console.error(e);}
    });
    document.querySelectorAll("#root p,#root blockquote,.cm-tr").forEach(function(el){
      if(el.closest(".rd-prose,.rd-actions"))return;
      try{format(el);}catch(e){console.error(e);}
    });
  }
  function schedule(){if(!timer)timer=setTimeout(scan,100);}
  function start(){
    scan();
    new MutationObserver(function(ms){
      for(var i=0;i<ms.length;i++){
        var m=ms[i];
        if(own(m.target))continue;
        if(m.type==="attributes"){
          if(prose.has(m.target)){schedule();return;}continue;
        }
        if(m.type==="childList"){
          var ns=Array.prototype.slice.call(m.addedNodes).concat(Array.prototype.slice.call(m.removedNodes));
          if(ns.length&&ns.every(own))continue;
        }
        schedule();return;
      }
    }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["hidden"]});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
