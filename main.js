const menuBtn = document.querySelector(".menu-btn");
const menu = document.getElementById("header-menu");

if (menuBtn && menu) {
    menuBtn.addEventListener("click", _ => {
        const isOpen = menu.classList.toggle("is-open");
        menuBtn.setAttribute("aria-expanded", isOpen);
    });
}

