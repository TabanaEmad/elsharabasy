import{t as e}from"./favorites.g4-UUe7x.js";var t=JSON.parse(document.body.dataset.searchIndex),n=document.querySelector(`[data-fav-grid]`),r=document.querySelector(`[data-fav-empty]`),i=document.querySelector(`[data-fav-sub]`);function a(){let a=e.get(),o=t.filter(e=>a.includes(e.handle));n.classList.toggle(`hidden`,o.length===0),n.classList.toggle(`grid`,o.length>0),r.classList.toggle(`hidden`,o.length>0),i.textContent=o.length?`${o.length} قطعة محفوظة`:`لسه محفظتش حاجة.`,n.innerHTML=o.map(e=>`
        <a href="/elsharabasy/products/${e.handle}" class="block bg-card">
          <img src="${e.image}" alt="" class="aspect-square w-full object-cover"/>
          <p class="mt-2.5 border-t border-line pt-2 text-[13px] font-bold">${e.title}</p>
          <p class="mt-1 text-[11px] font-bold text-gold">السعر عند الطلب</p>
        </a>`).join(``)}e.subscribe(a),a();