document.addEventListener("DOMContentLoaded", () => {

    /* =====================================================
       ELEMENTOS
       ===================================================== */

    const book =
        document.getElementById("book");

    const pages =
        Array.from(
            document.querySelectorAll(".page")
        );

    const openButton =
        document.getElementById("openButton");

    const nextButton =
        document.getElementById("nextButton");

    const prevButton =
        document.getElementById("prevButton");

    const pageIndicator =
        document.getElementById("pageIndicator");


    /* =====================================================
       CONFIGURAÇÕES
       ===================================================== */

    const totalPages =
        pages.length;

    let currentPage = 0;

    let isAnimating = false;

    const animationTime = 1200;


    /* =====================================================
       ORGANIZAR PÁGINAS
       ===================================================== */

    function organizePages() {

        pages.forEach((page, index) => {

            page.style.zIndex =
                totalPages - index;

        });

    }


    organizePages();


    /* =====================================================
       NÚMERO ROMANO
       ===================================================== */

    function toRoman(number) {

        const values = [
            [10, "X"],
            [9, "IX"],
            [5, "V"],
            [4, "IV"],
            [1, "I"]
        ];

        let result = "";


        for (
            const [value, symbol]
            of values
        ) {

            while (number >= value) {

                result += symbol;

                number -= value;

            }

        }


        return result;

    }


    /* =====================================================
       INDICADOR
       ===================================================== */

    function updateIndicator() {

        if (currentPage === 0) {

            pageIndicator.textContent =
                "CAPA";

            return;
        }


        pageIndicator.textContent =
            `${toRoman(currentPage)} / ${toRoman(totalPages - 1)}`;

    }


    /* =====================================================
       PRÓXIMA PÁGINA
       ===================================================== */

    function nextPage() {

        if (isAnimating) {
            return;
        }


        if (
            currentPage >=
            totalPages - 1
        ) {

            return;

        }


        isAnimating = true;


        const page =
            pages[currentPage];


        /*
            A página que será virada
            fica temporariamente por cima.
        */

        page.style.zIndex =
            totalPages + 20;


        requestAnimationFrame(() => {

            requestAnimationFrame(() => {

                page.classList.add(
                    "flipped"
                );


                currentPage++;


                updateIndicator();

            });

        });


        setTimeout(() => {

            page.style.zIndex =
                currentPage - 1;

            isAnimating = false;

        }, animationTime);

    }


    /* =====================================================
       PÁGINA ANTERIOR
       ===================================================== */

    function previousPage() {

        if (isAnimating) {
            return;
        }


        if (currentPage <= 0) {
            return;
        }


        isAnimating = true;


        currentPage--;


        const page =
            pages[currentPage];


        page.style.zIndex =
            totalPages + 20;


        requestAnimationFrame(() => {

            requestAnimationFrame(() => {

                page.classList.remove(
                    "flipped"
                );


                updateIndicator();

            });

        });


        setTimeout(() => {

            organizePages();

            isAnimating = false;

        }, animationTime);

    }


    /* =====================================================
       ABRIR CONVITE
       ===================================================== */

    function openInvitation(event) {

        if (event) {
            event.stopPropagation();
        }


        if (currentPage === 0) {

            nextPage();

        }

    }


    /* =====================================================
       BOTÃO DO LACRE
       ===================================================== */

    if (openButton) {

        openButton.addEventListener(
            "click",
            openInvitation
        );

    }


    /* =====================================================
       BOTÃO PRÓXIMO
       ===================================================== */

    if (nextButton) {

        nextButton.addEventListener(
            "click",
            (event) => {

                event.stopPropagation();

                nextPage();

            }
        );

    }


    /* =====================================================
       BOTÃO ANTERIOR
       ===================================================== */

    if (prevButton) {

        prevButton.addEventListener(
            "click",
            (event) => {

                event.stopPropagation();

                previousPage();

            }
        );

    }


    /* =====================================================
       TECLADO
       ===================================================== */

    document.addEventListener(
        "keydown",
        (event) => {

            if (
                event.key === "ArrowRight" ||
                event.key === " "
            ) {

                event.preventDefault();

                nextPage();

            }


            if (
                event.key === "ArrowLeft"
            ) {

                event.preventDefault();

                previousPage();

            }

        }
    );


    /* =====================================================
       SWIPE
       ===================================================== */

    let touchStartX = 0;

    let touchStartY = 0;

    let touchEndX = 0;

    let touchEndY = 0;


    book.addEventListener(
        "touchstart",
        (event) => {

            if (isAnimating) {
                return;
            }


            const touch =
                event.changedTouches[0];


            touchStartX =
                touch.clientX;


            touchStartY =
                touch.clientY;

        },
        {
            passive: true
        }
    );


    book.addEventListener(
        "touchend",
        (event) => {

            if (isAnimating) {
                return;
            }


            const touch =
                event.changedTouches[0];


            touchEndX =
                touch.clientX;


            touchEndY =
                touch.clientY;


            handleSwipe();

        },
        {
            passive: true
        }
    );


    function handleSwipe() {

        const horizontal =
            touchEndX -
            touchStartX;


        const vertical =
            touchEndY -
            touchStartY;


        /*
            Se o movimento for mais vertical,
            não vira a página.
        */

        if (
            Math.abs(horizontal) <
            Math.abs(vertical)
        ) {

            return;

        }


        /*
            Esquerda = próxima
        */

        if (
            horizontal < -45
        ) {

            nextPage();

        }


        /*
            Direita = anterior
        */

        if (
            horizontal > 45
        ) {

            previousPage();

        }

    }


    /* =====================================================
       CLIQUE NAS LATERAIS DO LIVRO
       ===================================================== */

    book.addEventListener(
        "click",
        (event) => {

            /*
                Não interfere no lacre
                ou nos botões.
            */

            if (
                event.target.closest("button")
            ) {

                return;

            }


            const rect =
                book.getBoundingClientRect();


            const x =
                event.clientX -
                rect.left;


            const percentage =
                x / rect.width;


            /*
                LADO DIREITO
            */

            if (
                percentage > .72
            ) {

                nextPage();

                return;

            }


            /*
                LADO ESQUERDO
            */

            if (
                percentage < .28
            ) {

                previousPage();

            }

        }
    );


    /* =====================================================
       LOCALIZAÇÃO
       ===================================================== */

    const locationButton =
        document.querySelector(
            ".location-button"
        );


    if (locationButton) {

        locationButton.addEventListener(
            "click",
            (event) => {

                event.stopPropagation();


                /*
                    FUTURO:

                    window.open(
                        "LINK_DO_GOOGLE_MAPS",
                        "_blank"
                    );
                */

                console.log(
                    "Botão de localização"
                );

            }
        );

    }


    /* =====================================================
       RSVP
       ===================================================== */

    const rsvpButton =
        document.querySelector(
            ".rsvp-button"
        );


    if (rsvpButton) {

        rsvpButton.addEventListener(
            "click",
            (event) => {

                event.stopPropagation();


                /*
                    FUTURO:

                    window.open(
                        "LINK_DO_WHATSAPP",
                        "_blank"
                    );
                */

                console.log(
                    "Botão de confirmação"
                );

            }
        );

    }


    /* =====================================================
       INICIALIZAÇÃO
       ===================================================== */

    updateIndicator();

});