const bgImage = document.getElementById("bgImage");
const backHomeButton = document.querySelector(".back-home-btn");

function setBackHomeButtonVisible(visible) {
    if (!backHomeButton) return;

    backHomeButton.classList.toggle("is-hidden", !visible);
    backHomeButton.setAttribute("aria-hidden", String(!visible));
    backHomeButton.tabIndex = visible ? 0 : -1;
}

function openEnvelope() {

    const scene = document.getElementById("scene");
    const bgImage = document.getElementById("bgImage");
    const music = document.getElementById("music");
    const musicBtn = document.getElementById("musicBtn");

    // Remove closing animation
    scene.classList.remove("closing");

    // Open envelope
    scene.classList.add("open");
    setBackHomeButtonVisible(false);
    updateViewportLayout();

    // Background fade in
    bgImage.classList.add("show");

    // Play music
    music.currentTime = 0;

    music.play()
        .then(function () {
            musicBtn.textContent = "🎵 Music On";
        })
        .catch(function (error) {
            console.log("Music error:", error);
            musicBtn.textContent = "🎵 Music Off";
        });
}



function closeEnvelope() {

    const scene = document.getElementById("scene");
    const bgImage = document.getElementById("bgImage");
    const music = document.getElementById("music");
    const musicBtn = document.getElementById("musicBtn");

    closePhotoLightbox();

    // Start photo closing animation
    scene.classList.add("closing");

    // Close envelope
    scene.classList.remove("open");
    setBackHomeButtonVisible(true);

    // Fade out background
    bgImage.classList.remove("show");

    // Stop music
    music.pause();
    music.currentTime = 0;

    // Music status
    musicBtn.textContent = "🎵 Music Off";

    // Remove closing class after animation
    setTimeout(function () {
        scene.classList.remove("closing");
    }, 800);
}

function toggleMusic() {

    const music = document.getElementById("music");
    const musicBtn = document.getElementById("musicBtn");

    if (music.paused) {

        music.play()
            .then(function () {

                musicBtn.textContent = "🎵 Music On";

            })
            .catch(function () {

                console.log("Music cannot play.");

            });

    } else {

        music.pause();

        musicBtn.textContent = "🎵 Music Off";
    }
}


/* =========================================================
   ORBIT PHOTO ZOOM
========================================================= */

const photoLightbox = document.getElementById("photoLightbox");
const lightboxImage = document.getElementById("lightboxImage");
const lightboxClose = document.getElementById("lightboxClose");
let photoToReturnFocus = null;

function openPhotoLightbox(photo) {
    const scene = document.getElementById("scene");
    const photoImage = photo.querySelector("img");

    if (!photoLightbox || !photoImage || !scene.classList.contains("open")) {
        return;
    }

    photoToReturnFocus = photo;
    lightboxImage.src = photoImage.currentSrc || photoImage.src;
    lightboxImage.alt = photoImage.alt;
    photoLightbox.hidden = false;
    photoLightbox.setAttribute("aria-hidden", "false");
    lightboxClose.focus();
}

function closePhotoLightbox() {
    if (!photoLightbox || photoLightbox.hidden) {
        return;
    }

    photoLightbox.hidden = true;
    photoLightbox.setAttribute("aria-hidden", "true");

    if (photoToReturnFocus && photoToReturnFocus.isConnected) {
        photoToReturnFocus.focus();
    }
}

document.querySelectorAll(".orbit-photo").forEach(function (photo) {
    photo.addEventListener("click", function () {
        openPhotoLightbox(photo);
    });

    photo.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openPhotoLightbox(photo);
        }
    });
});

lightboxClose.addEventListener("click", function (event) {
    event.preventDefault();
    event.stopPropagation();
    closePhotoLightbox();
});

photoLightbox.addEventListener("click", function (event) {
    if (event.target.closest(".lightbox-close")) {
        closePhotoLightbox();
    } else if (event.target === photoLightbox) {
        closePhotoLightbox();
    }
});

document.addEventListener("keydown", function (event) {
    if (photoLightbox.hidden) {
        return;
    }

    if (event.key === "Escape") {
        closePhotoLightbox();
    } else if (event.key === "Tab") {
        event.preventDefault();
        lightboxClose.focus();
    }
});


/* =========================================================
   REAL-TIME CALENDAR
========================================================= */

function updateCalendar() {

    const calendarMonth =
        document.getElementById("calendarMonth");

    const calendarDays =
        document.getElementById("calendarDays");

    if (!calendarMonth || !calendarDays) {
        return;
    }


    /* CURRENT REAL DATE */

    const now = new Date();

    const year = now.getFullYear();

    const month = now.getMonth();

    const today = now.getDate();


    /* MONTH NAME */

    const monthNames = [
        "JAN",
        "FEB",
        "MAR",
        "APR",
        "MAY",
        "JUN",
        "JUL",
        "AUG",
        "SEP",
        "OCT",
        "NOV",
        "DEC"
    ];


    /* SHOW CURRENT MONTH + YEAR */

    calendarMonth.textContent =
        monthNames[month] + " " + year;


    /* CLEAR OLD DAYS */

    calendarDays.innerHTML = "";


    /* FIRST DAY OF MONTH */

    const firstDay =
        new Date(year, month, 1).getDay();


    /* NUMBER OF DAYS */

    const daysInMonth =
        new Date(year, month + 1, 0).getDate();


    /* EMPTY SPACES BEFORE DAY 1 */

    for (
        let i = 0;
        i < firstDay;
        i++
    ) {

        const empty =
            document.createElement("span");

        empty.classList.add("empty");

        calendarDays.appendChild(empty);
    }


    /* CREATE DAYS */

    for (
        let day = 1;
        day <= daysInMonth;
        day++
    ) {

        const dayElement =
            document.createElement("span");


        dayElement.textContent = day;


        /* HIGHLIGHT TODAY */

        if (day === today) {

            dayElement.classList.add("today");
        }


        calendarDays.appendChild(dayElement);
    }
}


/* RUN CALENDAR */

document.addEventListener(
    "DOMContentLoaded",
    updateCalendar
);


/* UPDATE EVERY MINUTE */

setInterval(
    updateCalendar,
    60 * 1000
);


/* =========================================================
   FIXED STAGE CONTAIN SCALING
========================================================= */

function updateViewportLayout() {
    const stage = document.getElementById("stage");
    const rotateOverlay = document.getElementById("rotateOverlay");

    if (stage) {
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const scale = Math.min(
            viewportWidth / 1738,
            viewportHeight / 977
        );

        stage.style.left = ((viewportWidth - 1738 * scale) / 2) + "px";
        stage.style.top = ((viewportHeight - 977 * scale) / 2) + "px";
        stage.style.transform = "scale(" + scale + ")";
        stage.style.setProperty(
            "--tap-inset",
            Math.min(110, 22 / Math.max(scale * 0.9046, 0.05)) + "px"
        );
        stage.style.opacity = "1";

    }

    if (rotateOverlay) {
        const isTouchDevice = window.matchMedia("(pointer: coarse)").matches ||
            (navigator.maxTouchPoints || 0) > 0;
        const isPortrait = window.innerHeight > window.innerWidth;

        rotateOverlay.hidden = !(isTouchDevice && isPortrait);
    }
}

window.addEventListener("resize", updateViewportLayout);
window.addEventListener("orientationchange", updateViewportLayout);
window.addEventListener("load", updateViewportLayout);
document.addEventListener("visibilitychange", function () {
    if (!document.hidden) {
        updateCalendar();
        updateViewportLayout();
    }
});

updateViewportLayout();
