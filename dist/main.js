"use strict";
// LagnaBirnir – virkni ofan á HTML/CSS grunninn.
// TRANSLATIONS kemur úr src/translations.ts (hlaðið á undan þessari skrá).
// Texti síðunnar, verkin og stillingar koma úr content/*.json (vefumsjón).
// Þýtt með `npx tsc` yfir í dist/main.js.
const $ = (selector, root = document) => root.querySelector(selector);
const LANG_KEY = "lang";
let currentLang = "is";
const TEXT_FILES = ["sameiginlegt", "forsida", "thjonusta", "verk", "samband"];
// Gömul flokkaauðkenni (áður en flokkar urðu að frjálsum texta í CMS) – svo eldri færslur virki áfram.
const LEGACY_CATEGORIES = {
    leki: "Leki og viðgerðir",
    blondunartaeki: "Blöndunartæki og salerni",
    ofnar: "Ofnar og hitakerfi",
    "eldhus-bad": "Eldhús og baðherbergi",
};
const texts = new Map();
let works = null;
let settings = {};
/** Þýðir skilaboð úr TypeScript (sjá src/translations.ts). {breytur} eru fylltar inn. */
function t(is, vars = {}) {
    const base = currentLang === "en" ? TRANSLATIONS[is] ?? is : is;
    return base.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}
/** Velur íslensku eða ensku; ef enskan er tóm er íslenskan notuð. */
function pick(isText, enText) {
    return currentLang === "en" && enText?.trim() ? enText : isText ?? "";
}
/** Myndaslóðir úr CMS byrja á "/" – gerum þær afstæðar svo þær virki líka í Live Server. */
function assetPath(path) {
    return path.replace(/^\/+/, "");
}
async function fetchJson(path) {
    try {
        const res = await fetch(path, { cache: "no-cache" });
        if (!res.ok)
            throw new Error(String(res.status));
        return (await res.json());
    }
    catch (err) {
        console.warn(`[LagnaBirnir] Gat ekki sótt ${path}:`, err);
        return null;
    }
}
async function loadContent() {
    const [textGroups, workList, siteSettings] = await Promise.all([
        Promise.all(TEXT_FILES.map((name) => fetchJson(`content/textar/${name}.json`))),
        fetchJson("content/verk.json"),
        fetchJson("content/stillingar.json"),
    ]);
    textGroups.forEach((group) => {
        if (group)
            Object.entries(group).forEach(([key, entry]) => texts.set(key, entry));
    });
    works = Array.isArray(workList) ? workList : null;
    settings = siteSettings ?? {};
}
/** Setur texta inn í element; línubil í texta verða að <br>. */
function setMultiline(el, value) {
    const nodes = [];
    value.split("\n").forEach((line, i) => {
        if (i > 0)
            nodes.push(document.createElement("br"));
        nodes.push(document.createTextNode(line));
    });
    el.replaceChildren(...nodes);
}
function applyTexts() {
    if (!texts.size)
        return;
    document.querySelectorAll("[data-t]").forEach((el) => {
        const entry = texts.get(el.dataset.t ?? "");
        if (!entry)
            return;
        const value = pick(entry.is, entry.en);
        if (el.tagName === "TITLE")
            document.title = value;
        else
            setMultiline(el, value);
    });
    ["placeholder", "aria-label", "alt", "content"].forEach((attr) => {
        document.querySelectorAll(`[data-t-${attr}]`).forEach((el) => {
            const entry = texts.get(el.getAttribute(`data-t-${attr}`) ?? "");
            if (entry)
                el.setAttribute(attr, pick(entry.is, entry.en));
        });
    });
}
function telHref(phone) {
    const digits = phone.replace(/[^\d+]/g, "");
    return `tel:${digits.startsWith("+") ? digits : digits.length === 7 ? `+354${digits}` : digits}`;
}
function applySettings() {
    const phone = settings.simi?.trim();
    if (phone) {
        document.querySelectorAll("[data-phone]").forEach((el) => (el.textContent = phone));
        document.querySelectorAll('a[href^="tel:"]').forEach((a) => {
            a.href = telHref(phone);
            if (a.hasAttribute("aria-label"))
                a.setAttribute("aria-label", `${t("Hringja í síma")} ${phone}`);
        });
    }
    const email = settings.netfang?.trim();
    document.querySelectorAll("a[data-email]").forEach((a) => {
        a.hidden = !email;
        if (email) {
            a.href = `mailto:${email}`;
            a.textContent = email;
        }
    });
    document.querySelectorAll("[data-email-row]").forEach((el) => (el.hidden = !email));
    const portrait = settings.mynd_af_eiganda?.trim();
    const slot = $("[data-portrait]");
    if (portrait && slot) {
        let img = slot.tagName === "IMG" ? slot : null;
        if (!img) {
            img = document.createElement("img");
            img.setAttribute("data-portrait", "");
            img.width = 480;
            img.height = 600;
            slot.replaceWith(img);
        }
        img.src = assetPath(portrait);
        img.alt = t("Mynd af Birni");
    }
}
/** Íslenska heiti flokksins; það er líka lykillinn sem sían notar. */
function categoryKey(item) {
    const raw = (item.flokkur ?? "").trim();
    return LEGACY_CATEGORIES[raw] ?? raw;
}
/** Heiti flokks á völdu tungumáli. Enska heitið má vera skráð á hvaða verki sem er í flokknum. */
function categoryLabel(key) {
    if (currentLang !== "en")
        return key;
    const en = works?.find((w) => categoryKey(w) === key && w.flokkur_en?.trim())?.flokkur_en?.trim();
    return en ?? t(key);
}
/** Aðalmyndin fyrst, svo aukamyndirnar (tómar færslur úr CMS hunsaðar). */
function workImages(item) {
    const extra = (item.fleiri_myndir ?? []).map((m) => (typeof m === "string" ? m : m?.mynd ?? ""));
    return [item.mynd, ...extra].filter((m) => m && m.trim()).map(assetPath);
}
function workFigure(item) {
    const title = pick(item.titill_is, item.titill_en);
    const desc = pick(item.lysing_is, item.lysing_en);
    const images = workImages(item);
    const src = images[0];
    const figure = document.createElement("figure");
    figure.className = "work-item";
    figure.dataset.category = categoryKey(item);
    const link = document.createElement("a");
    link.className = "work-link";
    link.href = src;
    link.dataset.lightbox = "";
    link.dataset.caption = desc ? `${title} – ${desc}` : title;
    if (images.length > 1)
        link.dataset.images = JSON.stringify(images);
    const img = document.createElement("img");
    img.src = src;
    img.alt = title;
    img.loading = "lazy";
    img.width = 800;
    img.height = 600;
    link.append(img);
    if (images.length > 1) {
        const badge = document.createElement("span");
        badge.className = "work-count";
        badge.textContent = t("{count} myndir", { count: images.length });
        link.append(badge);
    }
    const caption = document.createElement("figcaption");
    const tag = document.createElement("span");
    tag.className = "tag";
    const key = categoryKey(item);
    tag.textContent = categoryLabel(key);
    tag.hidden = !key;
    const strong = document.createElement("strong");
    strong.textContent = title;
    caption.append(tag, strong);
    if (desc) {
        const span = document.createElement("span");
        span.textContent = desc;
        caption.append(span);
    }
    figure.append(link, caption);
    return figure;
}
function renderGalleries() {
    if (!works)
        return; // engin gögn: fyrirframgerðu myndirnar í HTML standa
    document.querySelectorAll("[data-gallery-list]").forEach((grid) => {
        const list = grid.dataset.galleryList === "featured" ? works.filter((w) => w.a_forsidu).slice(0, 3) : works;
        grid.replaceChildren(...list.filter((w) => w.mynd && w.titill_is).map(workFigure));
    });
    buildWorkFilters();
    applyWorkFilter();
}
function setLanguage(lang, save = true) {
    currentLang = lang;
    document.documentElement.lang = lang;
    applyTexts();
    applySettings();
    renderGalleries();
    document.querySelectorAll("[data-lang]").forEach((btn) => {
        btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang));
    });
    if (save) {
        try {
            localStorage.setItem(LANG_KEY, lang);
        }
        catch {
            /* einkavafri o.fl. */
        }
    }
    document.documentElement.classList.remove("i18n-pending");
}
async function initContent() {
    let initial = "is";
    try {
        const fromUrl = new URLSearchParams(location.search).get("lang");
        const saved = fromUrl ?? localStorage.getItem(LANG_KEY);
        if (saved === "en" || saved === "is")
            initial = saved;
    }
    catch {
        /* hunsa */
    }
    document.querySelectorAll("[data-lang]").forEach((btn) => {
        btn.addEventListener("click", () => setLanguage(btn.dataset.lang === "en" ? "en" : "is"));
    });
    await loadContent();
    setLanguage(initial, false);
}
// ---------- Valmynd í síma ----------
function initNav() {
    const toggle = $("[data-nav-toggle]");
    const nav = $("[data-nav]");
    if (!toggle || !nav)
        return;
    const setOpen = (open) => {
        toggle.setAttribute("aria-expanded", String(open));
        nav.classList.toggle("is-open", open);
        const label = $(".sr-only", toggle);
        if (label)
            label.textContent = open ? t("Loka valmynd") : t("Opna valmynd");
    };
    toggle.addEventListener("click", () => {
        setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    // Loka þegar smellt er á tengil eða ýtt á Escape
    nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape")
            setOpen(false);
    });
}
// ---------- Skuggi á haus þegar skrunað er ----------
function initHeaderShadow() {
    const header = $("[data-header]");
    if (!header)
        return;
    const update = () => {
        header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
}
// ---------- Þjónustutenglar fylla út formið ----------
function initServiceLinks() {
    const message = $("#message");
    const select = $("#service");
    // samband.html?thjonusta=Ofnar og hitakerfi  → velur þjónustuna í forminu
    const preset = new URLSearchParams(location.search).get("thjonusta");
    if (preset && select && Array.from(select.options).some((o) => o.value === preset))
        select.value = preset;
    document.querySelectorAll("[data-service]").forEach((link) => {
        link.addEventListener("click", () => {
            const service = link.dataset.service;
            if (!service)
                return;
            if (select && Array.from(select.options).some((o) => o.value === service)) {
                select.value = service;
            }
            else if (message && message.value.trim() === "") {
                message.value = `${service}: `;
            }
            window.setTimeout(() => message?.focus({ preventScroll: true }), 500);
        });
    });
}
// ---------- Myndir í formi ----------
const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
function formatBytes(bytes) {
    if (bytes < 1024 * 1024)
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
function initPhotoUploader(form) {
    const input = $("[data-photo-input]", form);
    const dropzone = $("[data-dropzone]", form);
    const list = $("[data-photo-list]", form);
    if (!input || !dropzone || !list)
        return null;
    let files = [];
    const previewUrls = new Map();
    const setError = (msg) => {
        showError(form, "photos", msg);
    };
    const render = () => {
        list.replaceChildren(...files.map((file, index) => {
            let url = previewUrls.get(file);
            if (!url) {
                url = URL.createObjectURL(file);
                previewUrls.set(file, url);
            }
            const li = document.createElement("li");
            li.className = "photo-item";
            const img = document.createElement("img");
            img.src = url;
            img.alt = file.name;
            const size = document.createElement("span");
            size.className = "photo-size";
            size.textContent = formatBytes(file.size);
            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "photo-remove";
            remove.setAttribute("aria-label", t("Fjarlægja {name}", { name: file.name }));
            remove.textContent = "×";
            remove.addEventListener("click", () => removeAt(index));
            li.append(img, size, remove);
            return li;
        }));
    };
    const removeAt = (index) => {
        const [removed] = files.splice(index, 1);
        const url = removed ? previewUrls.get(removed) : undefined;
        if (url) {
            URL.revokeObjectURL(url);
            previewUrls.delete(removed);
        }
        setError(null);
        render();
    };
    const addFiles = (incoming) => {
        const rejected = [];
        for (const file of Array.from(incoming)) {
            if (!file.type.startsWith("image/")) {
                rejected.push(t("{name} er ekki mynd.", { name: `„${file.name}“` }));
            }
            else if (file.size > MAX_PHOTO_BYTES) {
                rejected.push(t("{name} er stærri en 10 MB.", { name: `„${file.name}“` }));
            }
            else if (files.length >= MAX_PHOTOS) {
                rejected.push(t("Hámark {max} myndir.", { max: MAX_PHOTOS }));
                break;
            }
            else if (!files.some((f) => f.name === file.name && f.size === file.size)) {
                files.push(file);
            }
        }
        setError(rejected.length ? rejected.join(" ") : null);
        render();
        input.value = ""; // svo hægt sé að velja sömu mynd aftur
    };
    input.addEventListener("change", () => {
        if (input.files)
            addFiles(input.files);
    });
    ["dragenter", "dragover"].forEach((type) => dropzone.addEventListener(type, (e) => {
        e.preventDefault();
        dropzone.classList.add("is-dragover");
    }));
    ["dragleave", "drop"].forEach((type) => dropzone.addEventListener(type, () => dropzone.classList.remove("is-dragover")));
    dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        if (e.dataTransfer?.files.length)
            addFiles(e.dataTransfer.files);
    });
    return {
        getFiles: () => [...files],
        clear: () => {
            previewUrls.forEach((url) => URL.revokeObjectURL(url));
            previewUrls.clear();
            files = [];
            setError(null);
            render();
        },
    };
}
// ---------- Samskiptaform ----------
const validators = {
    name: (v) => (v.trim().length < 2 ? t("Skrifaðu nafnið þitt.") : null),
    phone: (v) => {
        if (v.trim() === "")
            return null; // valfrjálst
        const digits = v.replace(/[\s\-+()]/g, "");
        return /^\d{7,15}$/.test(digits) ? null : t("Símanúmerið lítur ekki rétt út.");
    },
    email: (v) => {
        if (v.trim() === "")
            return t("Skrifaðu netfangið þitt.");
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? null : t("Netfangið lítur ekki rétt út.");
    },
    message: (v) => (v.trim().length < 5 ? t("Segðu mér aðeins frá verkinu.") : null),
};
const FIELDS = Object.keys(validators);
function getInput(form, name) {
    return form.elements.namedItem(name);
}
function showError(form, name, error) {
    var _a;
    const input = (form.elements.namedItem(name) ?? form.querySelector(`#${name}`));
    if (!input)
        return;
    const field = input.closest(".field");
    const errorEl = $(`[data-error-for="${name}"]`, form);
    field?.classList.toggle("has-error", Boolean(error));
    input.setAttribute("aria-invalid", String(Boolean(error)));
    if (errorEl) {
        errorEl.id = `${name}-error`;
        errorEl.textContent = error ?? "";
        // Halda í aðrar lýsingar (t.d. leiðbeiningar við myndareit)
        const base = ((_a = input.dataset).describedby ?? (_a.describedby = input.getAttribute("aria-describedby") ?? ""));
        const ids = [base, error ? errorEl.id : ""].filter(Boolean).join(" ");
        if (ids)
            input.setAttribute("aria-describedby", ids);
        else
            input.removeAttribute("aria-describedby");
    }
}
function validateField(form, name) {
    const error = validators[name](getInput(form, name).value);
    showError(form, name, error);
    return error === null;
}
function readPayload(form, photos) {
    const data = new FormData(form);
    const get = (k) => String(data.get(k) ?? "").trim();
    return {
        name: get("name"),
        phone: get("phone"),
        email: get("email"),
        service: get("service"),
        message: get("message"),
        photos,
        botField: get("bot-field"),
    };
}
// ---------- Sending (Netlify Forms) ----------
// Formið heitir "fyrirspurn" í HTML (data-netlify="true"). Netlify tekur við því og
// sendir tilkynningu í tölvupósti (stillt í Netlify: Project configuration → Notifications).
// Netlify leyfir eina skrá í hverjum reit og mest 8 MB í hverri sendingu, svo myndirnar
// eru minnkaðar í vafranum og sendar sem mynd1–mynd5.
const FORM_NAME = "fyrirspurn";
const MAX_REQUEST_BYTES = 7.5 * 1024 * 1024; // smá borð undir 8 MB hámarki Netlify
const IMAGE_MAX_SIDE = 1600;
/** Á eigin tölvu (Live Server) er ekkert Netlify til að taka við, svo þá er bara prófað. */
function isLocalPreview() {
    return location.protocol === "file:" || ["localhost", "127.0.0.1", ""].includes(location.hostname);
}
/** Minnkar mynd í mest 1600 px á lengri hliðina og vistar sem JPEG. */
async function shrinkImage(file, quality = 0.82) {
    if (!file.type.startsWith("image/") || file.type === "image/gif")
        return file;
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, IMAGE_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
        if (!blob || blob.size >= file.size)
            return file;
        const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
        return new File([blob], name, { type: "image/jpeg" });
    }
    catch {
        return file; // t.d. HEIC sem vafrinn getur ekki lesið – sendum upprunalegu skrána
    }
}
async function buildFormData(payload) {
    const body = new FormData();
    body.append("form-name", FORM_NAME);
    body.append("name", payload.name);
    body.append("phone", payload.phone);
    body.append("email", payload.email);
    body.append("service", payload.service);
    body.append("message", payload.message);
    body.append("bot-field", payload.botField); // Netlify vill fá gildruna með í sendingunni
    let photos = await Promise.all(payload.photos.map((f) => shrinkImage(f)));
    let total = photos.reduce((sum, f) => sum + f.size, 0);
    if (total > MAX_REQUEST_BYTES) {
        photos = await Promise.all(payload.photos.map((f) => shrinkImage(f, 0.6)));
        total = photos.reduce((sum, f) => sum + f.size, 0);
    }
    if (total > MAX_REQUEST_BYTES)
        throw new Error("too-large");
    photos.forEach((photo, i) => body.append(`mynd${i + 1}`, photo, photo.name));
    return body;
}
async function sendInquiry(payload) {
    const body = await buildFormData(payload);
    if (isLocalPreview()) {
        console.info("[LagnaBirnir] Prófun á eigin tölvu – ekkert sent. Á lagnabirnir.is fer þetta á /api/fyrirspurn:", Object.fromEntries(Array.from(body.entries()).map(([k, v]) => [k, v instanceof File ? `${v.name} (${formatBytes(v.size)})` : v])));
        await new Promise((resolve) => setTimeout(resolve, 600));
        return;
    }
    // Cloudflare Pages Function (functions/api/fyrirspurn.js) sendir fyrirspurnina í pósti.
    // Ekki setja Content-Type: vafrinn setur multipart/form-data sjálfur.
    const res = await fetch("/api/fyrirspurn", { method: "POST", body });
    if (res.status === 413)
        throw new Error("too-large");
    if (!res.ok)
        throw new Error(`Villa ${res.status}`);
}
function initContactForm() {
    const form = $("[data-contact-form]");
    if (!form)
        return;
    const status = $("[data-form-status]", form);
    const uploader = initPhotoUploader(form);
    const button = $('button[type="submit"]', form);
    const setStatus = (text, kind = "") => {
        if (!status)
            return;
        status.textContent = text;
        status.classList.toggle("is-success", kind === "success");
        status.classList.toggle("is-error", kind === "error");
    };
    // Hreinsa villu um leið og notandinn lagar reitinn
    FIELDS.forEach((name) => {
        const input = getInput(form, name);
        input.addEventListener("input", () => {
            if (input.closest(".field")?.classList.contains("has-error"))
                validateField(form, name);
        });
        input.addEventListener("blur", () => {
            if (input.value.trim() !== "")
                validateField(form, name);
        });
    });
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        setStatus("");
        const results = FIELDS.map((name) => validateField(form, name));
        if (results.includes(false)) {
            const firstInvalid = FIELDS.find((_, i) => !results[i]);
            if (firstInvalid)
                getInput(form, firstInvalid).focus();
            return;
        }
        if (button)
            button.disabled = true;
        try {
            await sendInquiry(readPayload(form, uploader?.getFiles() ?? []));
            form.reset();
            uploader?.clear();
            setStatus(t("Takk! Fyrirspurnin er komin til mín og ég hef samband fljótlega."), "success");
        }
        catch (err) {
            const tooLarge = err instanceof Error && err.message === "too-large";
            setStatus(tooLarge
                ? t("Myndirnar eru of stórar saman. Prófaðu færri myndir.")
                : t("Eitthvað fór úrskeiðis. Reyndu aftur eða hringdu beint."), "error");
        }
        finally {
            if (button)
                button.disabled = false;
        }
    });
}
// ---------- Verkin: sía ----------
let currentFilter = "all";
function applyWorkFilter() {
    const group = $("[data-filters]");
    if (!group)
        return;
    const items = Array.from(document.querySelectorAll("[data-gallery-list='all'] .work-item"));
    let shown = 0;
    items.forEach((item) => {
        const match = currentFilter === "all" || item.dataset.category === currentFilter;
        item.hidden = !match;
        if (match)
            shown++;
    });
    group.querySelectorAll("[data-filter]").forEach((b) => {
        const active = b.dataset.filter === currentFilter;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
    });
    const empty = $("[data-work-empty]");
    if (empty)
        empty.hidden = shown > 0;
    const status = $("[data-filter-status]");
    if (status)
        status.textContent = t("{count} verk sýnd", { count: shown });
}
/** Býr til síuhnappana út frá flokkunum sem verkin í CMS nota, í þeirri röð sem þeir koma fyrst fyrir. */
function buildWorkFilters() {
    const group = $("[data-filters]");
    if (!group || !works)
        return;
    const keys = [];
    works
        .filter((w) => w.mynd && w.titill_is)
        .forEach((w) => {
        const key = categoryKey(w);
        if (key && !keys.includes(key))
            keys.push(key);
    });
    group.querySelectorAll("[data-filter]:not([data-filter='all'])").forEach((b) => b.remove());
    keys.forEach((key) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "filter-btn";
        b.dataset.filter = key;
        b.setAttribute("aria-pressed", "false");
        b.textContent = categoryLabel(key);
        group.append(b);
    });
    if (currentFilter !== "all" && !keys.includes(currentFilter))
        currentFilter = "all";
}
function initWorkFilters() {
    const group = $("[data-filters]");
    if (!group)
        return;
    group.addEventListener("click", (e) => {
        const b = e.target.closest("[data-filter]");
        if (!b)
            return;
        currentFilter = b.dataset.filter ?? "all";
        applyWorkFilter();
    });
}
// ---------- Verkin: ljósakassi ----------
function initLightbox() {
    const galleries = document.querySelectorAll("[data-gallery]");
    if (!galleries.length)
        return;
    const dialog = document.createElement("dialog");
    dialog.className = "lightbox";
    dialog.setAttribute("aria-label", "Mynd af verki");
    dialog.innerHTML = `
    <div class="lightbox-inner">
      <div class="lightbox-top">
        <span data-lb-count></span>
        <button type="button" class="lightbox-btn" data-lb-close aria-label="Loka">×</button>
      </div>
      <figure class="lightbox-figure">
        <img alt="" data-lb-img />
        <button type="button" class="lightbox-btn lightbox-prev" data-lb-prev aria-label="Fyrri mynd">‹</button>
        <button type="button" class="lightbox-btn lightbox-next" data-lb-next aria-label="Næsta mynd">›</button>
      </figure>
      <p class="lightbox-caption" data-lb-caption></p>
    </div>`;
    document.body.append(dialog);
    const img = $("[data-lb-img]", dialog);
    const caption = $("[data-lb-caption]", dialog);
    const count = $("[data-lb-count]", dialog);
    let slides = [];
    let current = 0;
    const slidesFor = (link) => {
        const alt = link.querySelector("img")?.alt ?? "";
        const caption = link.dataset.caption ?? alt;
        let srcs = [link.getAttribute("href") ?? ""];
        try {
            if (link.dataset.images)
                srcs = JSON.parse(link.dataset.images);
        }
        catch {
            /* sjálfgefið: ein mynd */
        }
        return srcs.map((src, i) => ({ src, alt, caption, part: i + 1, parts: srcs.length, link }));
    };
    const show = (index) => {
        current = (index + slides.length) % slides.length;
        const s = slides[current];
        img.src = s.src;
        img.alt = s.alt;
        caption.textContent = s.parts > 1 ? `${s.caption} (${s.part}/${s.parts})` : s.caption;
        count.textContent = `${current + 1} / ${slides.length}`;
    };
    galleries.forEach((gallery) => {
        gallery.addEventListener("click", (e) => {
            const link = e.target.closest("a[data-lightbox]");
            if (!link)
                return;
            e.preventDefault();
            // Aðeins sýnilegar myndir úr sama safni (virðir síuna)
            const links = Array.from(gallery.querySelectorAll("a[data-lightbox]")).filter((a) => !a.closest(".work-item")?.hidden);
            slides = links.flatMap(slidesFor);
            dialog.setAttribute("aria-label", t("Mynd af verki"));
            $("[data-lb-close]", dialog)?.setAttribute("aria-label", t("Loka"));
            $("[data-lb-prev]", dialog)?.setAttribute("aria-label", t("Fyrri mynd"));
            $("[data-lb-next]", dialog)?.setAttribute("aria-label", t("Næsta mynd"));
            show(Math.max(0, slides.findIndex((s) => s.link === link)));
            dialog.showModal();
        });
    });
    $("[data-lb-close]", dialog)?.addEventListener("click", () => dialog.close());
    $("[data-lb-prev]", dialog)?.addEventListener("click", () => show(current - 1));
    $("[data-lb-next]", dialog)?.addEventListener("click", () => show(current + 1));
    dialog.addEventListener("click", (e) => {
        // Smellt á bakgrunninn utan myndar lokar
        if (e.target === dialog || e.target.classList.contains("lightbox-figure"))
            dialog.close();
    });
    dialog.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft")
            show(current - 1);
        if (e.key === "ArrowRight")
            show(current + 1);
    });
    // Strjúka í síma
    let touchX = null;
    dialog.addEventListener("touchstart", (e) => (touchX = e.touches[0].clientX), { passive: true });
    dialog.addEventListener("touchend", (e) => {
        if (touchX === null)
            return;
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 50)
            show(current + (dx < 0 ? 1 : -1));
        touchX = null;
    });
}
// ---------- Ártal í fæti ----------
function initYear() {
    const el = $("[data-year]");
    if (el)
        el.textContent = String(new Date().getFullYear());
}
document.addEventListener("DOMContentLoaded", () => {
    initNav();
    initHeaderShadow();
    initServiceLinks();
    initContactForm();
    initWorkFilters();
    initLightbox();
    initYear();
    void initContent(); // sækir texta, verk og stillingar úr content/
});
//# sourceMappingURL=main.js.map