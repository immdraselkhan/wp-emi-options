(function(){
 "use strict";
 function node(tag,text){var n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
 function init(root){
  if(root.dataset.ready)return;root.dataset.ready="1";
  var body=root.querySelector(".wpemi-body"), api=root.dataset.api, catalog, sequence=0;
  function request(path,options){return fetch(api+path,Object.assign({cache:"no-store",credentials:"omit"},options||{})).then(function(r){return r.json().then(function(d){if(!r.ok)throw Error(d.message || "Unable to load EMI options.");return d;});});}
  function load(){body.textContent="Loading EMI options…";request("catalog").then(render).catch(function(e){body.textContent=e.message;var retry=node("button","Retry");retry.type="button";retry.onclick=load;body.append(retry);});}
  function render(data){
   catalog=data;body.replaceChildren();
   if(!data.banks.length){body.append(node("p","EMI options are currently unavailable."));return;}
   var form=node("form"), fields=node("div"), amount=node("input"), bank=node("select"), tenure=node("select"), result=node("div"), submit=node("button","Calculate EMI"), hint=node("p"), disclaimer=node("p",data.settings.disclaimer);
   fields.className="wpemi-fields";result.className="wpemi-result";result.setAttribute("role","status");result.setAttribute("aria-live","polite");
   amount.type="number";amount.step="0.01";amount.min="0.01";amount.max="1000000000";amount.required=true;amount.value=root.dataset.amount || "";
   function label(text,control){var l=node("label",text);l.append(control);fields.append(l);}
   label("Purchase amount ("+data.settings.currency+")",amount);label("Select bank",bank);label("Tenure",tenure);
   data.banks.forEach(function(b){var o=node("option",b.name);o.value=b.id;bank.append(o);});
   function update(){sequence++;result.replaceChildren();var b=data.banks.find(function(b){return b.id===bank.value;});tenure.replaceChildren();b.plans.forEach(function(p){var o=node("option",p.months+" months · "+p.rate+"% charge");o.value=p.months;tenure.append(o);});amount.min=String(Math.max(Number(data.settings.minimum),Number(b.minimum),0.01));hint.textContent="Minimum amount: "+amount.min+" "+data.settings.currency+". Charge is applied once, not annually.";}
   bank.onchange=update;amount.oninput=function(){sequence++;result.replaceChildren();};tenure.onchange=function(){sequence++;result.replaceChildren();};update();
   submit.type="submit";disclaimer.className="wpemi-disclaimer";
   form.append(fields,hint,submit);body.append(form,result,disclaimer);
   form.onsubmit=function(e){e.preventDefault();var current=++sequence;submit.disabled=true;result.textContent="Calculating…";
    request("calculate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({amount:amount.value,bank:bank.value,months:tenure.value})}).then(function(r){if(current!==sequence)return;result.replaceChildren();var format;try{format=new Intl.NumberFormat(undefined,{style:"currency",currency:r.currency});}catch(e){format={format:function(n){return r.currency+" "+n.toFixed(2);}};}
     var dl=node("dl");[["Monthly installment",r.monthly],["Final installment",r.final],["EMI charge ("+r.rate+"%)",r.charge],["Total payable",r.total]].forEach(function(v){dl.append(node("dt",v[0]),node("dd",format.format(v[1])));});result.append(dl,node("p","First "+(r.months-1)+" installment(s) at the monthly amount; final installment includes rounding adjustment."));
    }).catch(function(e){if(current===sequence)result.textContent=e.message;}).finally(function(){submit.disabled=false;});
   };
   root.addEventListener("wpemi:amount",function(e){if(e.detail && Number.isFinite(Number(e.detail.amount))){amount.value=e.detail.amount;root.dataset.amount=e.detail.amount;sequence++;result.replaceChildren();}});
  }
  load();
 }
 window.WPEMI={init:function(container){(container||document).querySelectorAll(".wpemi-calculator").forEach(init);}};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){window.WPEMI.init();});else window.WPEMI.init();
}());
