import{o as E,f as u}from"./auth-DxzlF7J9.js";import{i as F}from"./Header-lOQpAMLH.js";import{c as m,e as s,$ as l,b as g,a as d}from"./dom-B3dHdyr0.js";import{c as $}from"./products-DopQQpEM.js";import{g as A,b as B}from"./categories-DP6ENP1_.js";import{a as R,t as P}from"./favorites-VatU-Z0b.js";import{M as h,a as x}from"./Modal-DYTCxIND.js";F({});let c=null,b=null,_=null;function C(e,{duration:a=3e3}={}){c&&(clearTimeout(b),clearTimeout(_),c.remove(),c=null),c=m("div",{class:"toast",role:"status","aria-live":"polite"},e),document.body.appendChild(c),requestAnimationFrame(()=>c?.classList.add("toast--show")),b=setTimeout(()=>{c?.classList.remove("toast--show"),_=setTimeout(()=>{c?.remove(),c=null},300)},a)}const S="redeal_recently_viewed",M=8;function L(){try{const e=localStorage.getItem(S),a=e?JSON.parse(e):[];return Array.isArray(a)?a.map(String):[]}catch{return[]}}function N(e){const a=L().filter(r=>String(r)!==String(e));a.unshift(String(e));const t=a.slice(0,M);try{localStorage.setItem(S,JSON.stringify(t))}catch{}return t}let o=null,y=0;function T(){const a=new URLSearchParams(window.location.search).get("id")?.trim();if(!a){w();return}if(o=$(a),!o){w();return}o.isFavorite=R(o.id),N(o.id),z(o),V(),document.title=`${s(o.title)} — ReDeal`}async function I(){if(!o)return;const e={title:o.title,text:`${o.title} - ${o.price} on ReDeal`,url:window.location.href};try{if(navigator.share&&navigator.canShare(e)){await navigator.share(e);return}}catch(a){a.name}try{await navigator.clipboard.writeText(window.location.href),C("Link copied to clipboard!")}catch(a){console.warn("Clipboard write failed:",a),q()}}function O(e,a){I()}function q(){const e=m("input",{type:"text",class:"form-input",value:window.location.href,readonly:!0,style:"font-family: var(--font-mono); font-size: var(--text-sm);"});e.addEventListener("click",()=>e.select()),e.addEventListener("focus",()=>e.select()),new h({title:"Share Link",content:m("div",{},[m("p",{style:"margin-bottom: var(--space-md); color: var(--color-text-secondary);"},"Unable to copy automatically. Please copy the link below:"),m("div",{class:"form-group"},e),m("p",{class:"form-hint"},"Click the link to select all, then press Ctrl+C (Cmd+C on Mac) to copy.")]),actions:[{label:"Close",variant:"btn--primary",primary:!0}]}).open()}function z(e){const a=l("#product-detail-container"),t=l("#product-not-found");a&&(t&&(t.hidden=!0),a.hidden=!1,a.innerHTML=`
    <!-- Breadcrumb -->
    <nav class="product-breadcrumb" aria-label="Breadcrumb">
      <span class="product-breadcrumb__item">
        <a href="index.html" class="product-breadcrumb__link">Home</a>
        <span class="product-breadcrumb__separator" aria-hidden="true">/</span>
      </span>
      <span class="product-breadcrumb__item">
        <a href="marketplace.html" class="product-breadcrumb__link">Marketplace</a>
        <span class="product-breadcrumb__separator" aria-hidden="true">/</span>
      </span>
      <span class="product-breadcrumb__item">
        <span class="product-breadcrumb__current" aria-current="page">${s(e.title)}</span>
      </span>
    </nav>

    <!-- Product Detail Grid (Desktop: two-column layout) -->
    <div class="product-detail-grid">
      <!-- Gallery -->
      <section class="product-gallery" aria-label="Product images">
        <div class="gallery__main" role="img" aria-label="${s(e.title)} main image">
          <img
            class="gallery__main-image"
            src="${g(e.image)}"
            alt="${s(e.title)}"
            loading="eager"
          >
          <div class="gallery__placeholder" hidden>
            <svg class="icon icon--xl" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <path d="M21 15l-5-5L5 21"/>
            </svg>
          </div>
        </div>
        <div class="gallery__thumbs" role="tablist" aria-label="Product thumbnails">
          <button
            class="gallery__thumb gallery__thumb--active"
            role="tab"
            aria-selected="true"
            aria-label="${s(e.title)}"
            data-index="0"
          >
            <img src="${g(e.image)}" alt="" loading="lazy">
          </button>
        </div>
      </section>

      <!-- Product Info -->
      <div class="product-info">
      <header class="product-info__header">
        <div class="product-info__badges">
          <span class="badge badge--primary">${s(A(e.category))}</span>
          <span class="badge badge--neutral">${s(B(e.condition))}</span>
        </div>
        <h1 class="product-info__title">${s(e.title)}</h1>
        <div class="product-info__price price price--large">${s(e.price)}</div>
      </header>

      <div class="product-info__meta">
        <span class="product-info__meta-item">
          <svg class="product-info__meta-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
            <circle cx="12" cy="10" r="3"/>
          </svg>
          <span>${s(e.location)}</span>
        </span>
        <span class="product-info__meta-item">
          <svg class="product-info__meta-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <path d="M12 6v6l4 2"/>
          </svg>
          <span>Listed ${s(e.timeAgo)}</span>
        </span>
      </div>

      <div class="product-info__description">
        ${s(e.description)}
      </div>

      ${e.defects&&e.defects.length>0?`
        <section class="product-info__section" aria-labelledby="defects-heading">
          <h2 id="defects-heading" class="product-info__section-title">Defects & Functionality</h2>
          <ul class="product-info__defects">
            ${e.defects.map(r=>`
              <li class="product-info__defect">
                <svg class="product-info__defect-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"/>
                  <path d="M12 8v4M12 16h.01"/>
                </svg>
                <span>${s(r)}</span>
              </li>
            `).join("")}
          </ul>
        </section>
      `:""}

      <!-- Seller Card -->
      <section class="seller-card" aria-labelledby="seller-heading">
        <div class="seller-card__avatar">
          <div class="avatar avatar--lg" aria-hidden="true">${s(e.sellerInitials)}</div>
        </div>
        <div class="seller-card__info">
          <h2 id="seller-heading" class="seller-card__name">${s(e.sellerName)}</h2>
          <div class="seller-card__rating">
            <div class="rating">
              <div class="rating__stars" aria-hidden="true">
                ${H(e.sellerRating)}
              </div>
              <span class="rating__value">${e.sellerRating.toFixed(1)}</span>
              <span class="rating__count">(${e.sellerReviews} reviews)</span>
            </div>
          </div>
        </div>
        <div class="seller-card__action">
          <button class="btn btn--ghost btn--sm" data-action="message-seller">Message</button>
        </div>
      </section>

      <!-- Actions (inside .product-info) -->
      <div class="product-actions" role="group" aria-label="Product actions">
        <div class="product-actions__primary">
          <button class="btn btn--primary btn--lg btn--block" data-action="make-offer">
            <svg class="btn__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
            Make Offer
          </button>
        </div>
        <div class="product-actions__secondary">
          <button class="favorite-btn ${e.isFavorite?"favorite-btn--active":""}" data-action="toggle-favorite" aria-label="${e.isFavorite?"Remove from favorites":"Add to favorites"}" aria-pressed="${e.isFavorite}">
            <svg class="icon icon--md" aria-hidden="true" viewBox="0 0 24 24" fill="${e.isFavorite?"currentColor":"none"}" stroke="currentColor" stroke-width="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </button>
          <button class="btn btn--secondary btn--lg btn--block" data-action="message-seller">
            <svg class="btn__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            Message Seller
          </button>
        </div>
      </div>
    </div> <!-- /product-info -->
    </div> <!-- /product-detail-grid -->

    <!-- Mobile Action Bar -->
    <div class="action-bar" role="toolbar" aria-label="Product actions">
      <button class="action-bar__item action-bar__item--favorite favorite-btn ${e.isFavorite?"favorite-btn--active":""}" data-action="toggle-favorite" aria-label="${e.isFavorite?"Remove from favorites":"Add to favorites"}" aria-pressed="${e.isFavorite}">
        <svg class="icon icon--md" aria-hidden="true" viewBox="0 0 24 24" fill="${e.isFavorite?"currentColor":"none"}" stroke="currentColor" stroke-width="2">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </svg>
      </button>
      <button class="action-bar__item btn btn--secondary btn--block" data-action="message-seller">
        <svg class="btn__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
        </svg>
        <span>Message</span>
      </button>
      <button class="action-bar__item btn btn--primary btn--block" data-action="make-offer">Make Offer</button>
    </div>

    ${D(e)}
  `)}function D(e){const a=L().filter(t=>String(t)!==String(e.id)).map(t=>$(t)).filter(Boolean).slice(0,M);return a.length===0?"":`
    <!-- Recently Viewed -->
    <section class="recently-viewed" aria-labelledby="recently-viewed-heading">
      <h2 id="recently-viewed-heading" class="recently-viewed__title">Recently viewed</h2>
      <div class="recently-viewed__list">
        ${a.map(t=>`
          <a class="recently-viewed__card" href="product.html?id=${encodeURIComponent(t.id)}">
            <img class="recently-viewed__thumb" src="${g(t.image)}" alt="" loading="lazy" width="64" height="64">
            <span class="recently-viewed__info">
              <span class="recently-viewed__name">${s(t.title)}</span>
              <span class="recently-viewed__price">${s(t.price)}</span>
            </span>
          </a>
        `).join("")}
      </div>
    </section>
  `}function H(e){const a=Math.floor(e),t=e%1>=.5,r=5-a-(t?1:0);let i="";for(let n=0;n<a;n++)i+=`
      <svg class="rating__star rating__star--filled" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
      </svg>
    `;t&&(i+=`
      <svg class="rating__star rating__star--filled" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
      </svg>
    `);for(let n=0;n<r;n++)i+=`
      <svg class="rating__star" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
      </svg>
    `;return i}function w(){const e=l("#product-detail-container"),a=l("#product-not-found");e&&(e.hidden=!0),a&&(a.hidden=!1),document.title="Product Not Found — ReDeal"}function V(){window.addEventListener("favorites:changed",Y),u(document,".product-detail-header__share","click",O),u(document,'[data-action="toggle-favorite"]',"click",G),u(document,'[data-action="message-seller"]',"click",U),u(document,'[data-action="make-offer"]',"click",j),u(document,".gallery__thumb","click",k),u(document,".gallery__thumb","keydown",(t,r)=>{(t.key==="Enter"||t.key===" ")&&(t.preventDefault(),k(t,r))});const e=l(".gallery__main-image"),a=l(".gallery__placeholder");if(e){const t=()=>{e.classList.remove("gallery__main-image--loading"),a&&(a.hidden=!0)},r=()=>{console.error("Image failed to load:",e.src),e.classList.add("gallery__main-image--error"),e.hidden=!0,a&&(a.hidden=!1)};e.complete?e.naturalWidth>0?t():r():(e.addEventListener("load",t,{once:!0}),e.addEventListener("error",r,{once:!0}))}d(".gallery__thumb img").forEach(t=>{t.addEventListener("error",()=>{t.hidden=!0,t.style.display="none"})}),d(".recently-viewed__thumb").forEach(t=>{t.addEventListener("error",()=>{t.hidden=!0})})}function Y(e){if(!o)return;const{id:a,isFavorite:t}=e.detail;a===o.id&&(o.isFavorite=t,d('[data-action="toggle-favorite"]').forEach(i=>{i.classList.toggle("favorite-btn--active",t),i.setAttribute("aria-label",t?"Remove from favorites":"Add to favorites"),i.setAttribute("aria-pressed",t);const n=i.querySelector("svg");n&&n.setAttribute("fill",t?"currentColor":"none")}))}function G(e,a){if(!o)return;const t=P(o.id);o.isFavorite=t,C(t?"Added to favorites":"Removed from favorites"),d('[data-action="toggle-favorite"]').forEach(i=>{i.classList.toggle("favorite-btn--active",t),i.setAttribute("aria-label",t?"Remove from favorites":"Add to favorites"),i.setAttribute("aria-pressed",t);const n=i.querySelector("svg");n&&n.setAttribute("fill",t?"currentColor":"none")})}function U(e,a){if(!o)return;new h({title:"Message Seller",content:`
      <div class="prototype-badge">Prototype — Messaging not connected</div>
      <p style="margin-bottom: var(--space-md); color: var(--color-text-secondary);">
        This is a prototype. The messaging feature is not yet connected to a backend.
      </p>
      <p style="margin-bottom: var(--space-md); color: var(--color-text-secondary);">
        You would be messaging <strong>${s(o.sellerName)}</strong> about <strong>"${s(o.title)}"</strong>.
      </p>
      <form id="message-form">
        <div class="form-group">
          <label for="message-input" class="form-label">Your Message</label>
          <textarea id="message-input" class="form-textarea" rows="4" placeholder="Hi, I'm interested in this item..." required></textarea>
          <span class="form-hint">Your message will be sent when messaging is implemented.</span>
        </div>
      </form>
    `,actions:[{label:"Cancel",variant:"btn--secondary"},{label:"Send Message",variant:"btn--primary",primary:!0,handler:n=>((n.modal.querySelector("textarea")?.value??"").trim()&&n.close().then(()=>{requestAnimationFrame(()=>{x({title:"Message Sent",message:"Your message has been sent to the seller. (Prototype — no backend.)"}).then(()=>{a?.isConnected&&a.focus()})})}),!1)}]}).open();const r=l("#message-input"),i=d(".modal__footer .btn--primary")[0];r&&i&&(i.disabled=!0,r.addEventListener("input",()=>{i.disabled=!r.value.trim()}))}function j(e,a){if(!o)return;new h({title:"Make Offer",content:`
      <div class="prototype-badge">Prototype — No actual transaction</div>
      <p style="margin-bottom: var(--space-md); color: var(--color-text-secondary);">
        This is a prototype. No actual transaction will occur.
      </p>
      <p style="margin-bottom: var(--space-md); color: var(--color-text-secondary);">
        Current price: <strong>${s(o.price)}</strong>
      </p>
      <form id="offer-form">
        <div class="form-group">
          <label for="offer-input" class="form-label">Your Offer (₱)</label>
          <input
            type="number"
            id="offer-input"
            class="form-input"
            min="1"
            step="1"
            placeholder="Enter your offer"
            required
            autocomplete="off"
          >
          <span class="form-hint">Enter an amount in Philippine Pesos (₱).</span>
        </div>
      </form>
    `,actions:[{label:"Cancel",variant:"btn--secondary"},{label:"Submit Offer",variant:"btn--primary",primary:!0,handler:n=>{const v=(n.modal.querySelector('input[type="number"], input')?.value??"").trim(),p=Number(v);return!v||!Number.isFinite(p)||p<=0||n.close().then(()=>{requestAnimationFrame(()=>{x({title:"Offer Sent",message:`Your offer of ₱${p.toLocaleString()} has been sent. (Prototype — no backend.)`}).then(()=>{a?.isConnected&&a.focus()})})}),!1}}]}).open();const r=l("#offer-input"),i=d(".modal__footer .btn--primary")[0];r&&i&&(i.disabled=!0,r.addEventListener("input",()=>{const n=parseInt(r.value,10);i.disabled=isNaN(n)||n<1}))}function k(e,a){const t=parseInt(a.dataset.index,10);if(isNaN(t)||t===y)return;d(".gallery__thumb").forEach((n,f)=>{n.classList.toggle("gallery__thumb--active",f===t),n.setAttribute("aria-selected",f===t)});const r=l(".gallery__main-image"),i=l(".gallery__placeholder");r&&o&&(r.src=o.image,r.alt=`${o.title} - Image ${t+1}`,r.classList.add("gallery__main-image--loading"),r.hidden=!1,i&&(i.hidden=!0)),y=t}E(T);
