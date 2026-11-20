const menuBtn = document.querySelector(".menu-btn");
const menu = document.getElementById("header-menu");

if (menuBtn && menu) {
    menuBtn.addEventListener("click", () => {
        const isOpen = menu.classList.toggle("is-open");
        menuBtn.setAttribute("aria-expanded", isOpen);
    });
}

const mainPhoto = document.querySelector(".gallery-main img");
const thumbs = document.querySelectorAll(".gallery-thumbs button");

thumbs.forEach((btn) => {
    btn.addEventListener("click", () => {
        mainPhoto.src = btn.dataset.src;
        mainPhoto.alt = btn.dataset.alt;
        thumbs.forEach((b) => b.removeAttribute("aria-current"));
        btn.setAttribute("aria-current", "true");
    });
});
