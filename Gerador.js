const form = document.querySelector("#analise");
const imageInput = document.querySelector("#image-upload");
const uploadArea = document.querySelector("#upload-area");

const previewContainer = document.querySelector("#image-preview-container");
const previewImage = document.querySelector("#image-preview");
const imageName = document.querySelector("#image-name");

const altText = document.querySelector("#alt-text");
const results = document.querySelector("#results");
const resultStatus = document.querySelector("#result-status");
const checklistResults = document.querySelector("#checklist-results");
const recommendationText = document.querySelector("#recommendation-text");
const copyButton = document.querySelector("#copy-alt");
const formMessage = document.querySelector("#form-message");

let selectedFile = null;
let previewUrl = "";

/* Seleção de arquivo */

imageInput.addEventListener("change", () => {
    const file = imageInput.files[0];

    if (file) {
        loadImage(file);
    }
});

/* Arrastar e soltar */

["dragenter", "dragover"].forEach((eventName) => {
    uploadArea.addEventListener(eventName, (event) => {
        event.preventDefault();
        uploadArea.classList.add("drag-active");
    });
});

["dragleave", "drop"].forEach((eventName) => {
    uploadArea.addEventListener(eventName, (event) => {
        event.preventDefault();
        uploadArea.classList.remove("drag-active");
    });
});

uploadArea.addEventListener("drop", (event) => {
    const file = event.dataTransfer.files[0];

    if (!file) {
        return;
    }

    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    imageInput.files = dataTransfer.files;

    loadImage(file);
});

/* Carrega a prévia da imagem */

function loadImage(file) {
    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp"
    ];

    const maxSize = 5 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
        showMessage("Escolha uma imagem PNG, JPG, JPEG ou WEBP.", true);
        imageInput.value = "";
        return;
    }

    if (file.size > maxSize) {
        showMessage("A imagem deve ter no máximo 5 MB.", true);
        imageInput.value = "";
        return;
    }

    selectedFile = file;

    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
    }

    previewUrl = URL.createObjectURL(file);

    previewImage.src = previewUrl;
    previewImage.alt = "";
    imageName.textContent = file.name;

    previewContainer.hidden = false;
    results.hidden = true;

    showMessage("Imagem selecionada com sucesso.");
}

/* Avalia o ALT */

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const imageType = document.querySelector(
        'input[name="image-type"]:checked'
    );

    const alt = altText.value.trim();

    if (!selectedFile) {
        showMessage("Envie uma imagem antes de continuar.", true);
        return;
    }

    if (!imageType) {
        showMessage("Escolha o tipo da imagem.", true);
        return;
    }

    const evaluation = evaluateAlt(alt, imageType.value);

    renderResults(evaluation);

    results.hidden = false;

    results.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    showMessage("Avaliação concluída.");
});

/* Regras locais de avaliação */

function evaluateAlt(alt, imageType) {
    const checks = [];
    let positiveCount = 0;
    let warningCount = 0;

    const hasText = alt.length > 0;
    const startsWithImage = /^(imagem|foto|figura)\s+(de|do|da)/i.test(alt);
    const looksLikeFileName =
        /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(alt) ||
        /[_-]/.test(alt);

    const genericWords = [
        "imagem",
        "foto",
        "figura",
        "coisa",
        "arquivo"
    ];

    const isTooGeneric = genericWords.includes(alt.toLowerCase());

    if (imageType === "decorative") {
        if (hasText) {
            checks.push({
                type: "warning",
                text: "Imagens decorativas devem usar ALT vazio."
            });

            warningCount++;
        } else {
            checks.push({
                type: "ok",
                text: "A imagem decorativa está com o ALT vazio, como recomendado."
            });

            positiveCount++;
        }

        return {
            status: hasText ? "Status: Precisa melhorar" : "Status: Adequado",
            isGood: !hasText,
            checks,
            suggestion: 'Use alt="" para que leitores de tela ignorem a imagem decorativa.'
        };
    }

    if (!hasText) {
        checks.push({
            type: "warning",
            text: "O texto alternativo está vazio."
        });

        warningCount++;
    } else {
        checks.push({
            type: "ok",
            text: "O texto alternativo não está vazio."
        });

        positiveCount++;
    }

    if (startsWithImage) {
        checks.push({
            type: "warning",
            text: "Evite começar com “Imagem de” ou “Foto de”."
        });

        warningCount++;
    } else if (hasText) {
        checks.push({
            type: "ok",
            text: "O ALT não usa expressões desnecessárias."
        });

        positiveCount++;
    }

    if (looksLikeFileName) {
        checks.push({
            type: "warning",
            text: "Evite usar nomes de arquivo como texto alternativo."
        });

        warningCount++;
    }

    if (isTooGeneric) {
        checks.push({
            type: "warning",
            text: "Descreva a informação importante transmitida pela imagem."
        });

        warningCount++;
    } else if (hasText) {
        checks.push({
            type: "ok",
            text: "O ALT contém uma descrição em texto."
        });

        positiveCount++;
    }

    if (alt.length > 125) {
        checks.push({
            type: "warning",
            text: "O ALT está longo. Tente usar uma descrição mais objetiva."
        });

        warningCount++;
    } else if (alt.length > 0 && alt.length < 5) {
        checks.push({
            type: "warning",
            text: "O ALT está muito curto para transmitir contexto."
        });

        warningCount++;
    } else if (hasText) {
        checks.push({
            type: "ok",
            text: "O comprimento do ALT está adequado."
        });

        positiveCount++;
    }

    const suggestion = getSuggestion(alt, imageType, warningCount);

    return {
        status:
            warningCount === 0
                ? "Status: Adequado"
                : "Status: Precisa melhorar",
        isGood: warningCount === 0,
        checks,
        suggestion,
        positiveCount,
        warningCount
    };
}

/* Sugestões conforme o tipo de imagem */

function getSuggestion(alt, imageType, warningCount) {
    if (warningCount === 0 && alt) {
        return `“${alt}”`;
    }

    const suggestions = {
        informative:
            "Descreva o elemento principal e a informação relevante transmitida pela imagem.",
        icon:
            "Descreva a ação do ícone, por exemplo: “Buscar”, “Fechar menu” ou “Abrir configurações”.",
        text:
            "Inclua o texto importante presente na imagem e o contexto necessário para entendê-lo."
    };

    return suggestions[imageType];
}

/* Mostra o resultado */

function renderResults(evaluation) {
    resultStatus.textContent = evaluation.status;

    resultStatus.classList.remove(
        "warning-status",
        "success-status"
    );

    resultStatus.classList.add(
        evaluation.isGood ? "success-status" : "warning-status"
    );

    checklistResults.replaceChildren();

    evaluation.checks.forEach((check) => {
        const item = document.createElement("li");
        const icon = document.createElement("i");
        const text = document.createElement("span");

        item.className =
            check.type === "ok" ? "check-ok" : "check-warning";

        icon.className =
            check.type === "ok"
                ? "bi bi-check-circle-fill"
                : "bi bi-exclamation-triangle-fill";

        icon.setAttribute("aria-hidden", "true");
        text.textContent = check.text;

        item.append(icon, text);
        checklistResults.append(item);
    });

    recommendationText.textContent = evaluation.suggestion;
}

/* Copia a sugestão */

copyButton.addEventListener("click", async () => {
    const text = recommendationText.textContent
        .replaceAll("“", "")
        .replaceAll("”", "");

    try {
        await navigator.clipboard.writeText(text);

        const originalText = copyButton.innerHTML;

        copyButton.innerHTML =
            '<i class="bi bi-check-lg" aria-hidden="true"></i> Copiado!';

        setTimeout(() => {
            copyButton.innerHTML = originalText;
        }, 2000);
    } catch {
        showMessage(
            "Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.",
            true
        );
    }
});

/* Mensagem abaixo do formulário */

function showMessage(text, isError = false) {
    formMessage.textContent = text;
    formMessage.style.color = isError ? "#d72635" : "#087443";
}