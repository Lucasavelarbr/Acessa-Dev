<?php
declare(strict_types=1);

header("Content-Type: application/json; charset=utf-8");
header("X-Content-Type-Options: nosniff");

function answer(int $status, array $data): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function isPublicIp(string $host): bool {
    $ips = gethostbynamel($host);

    if ($ips === false || count($ips) === 0) {
        return false;
    }

    foreach ($ips as $ip) {
        $isPublic = filter_var(
            $ip,
            FILTER_VALIDATE_IP,
            FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
        );

        if ($isPublic === false) {
            return false;
        }
    }

    return true;
}

function resolveUrl(string $src, string $baseUrl): string {
    if ($src === "") {
        return "";
    }

    if (preg_match("/^https?:\/\//i", $src)) {
        return $src;
    }

    $base = parse_url($baseUrl);

    if (!$base || !isset($base["scheme"], $base["host"])) {
        return "";
    }

    if (str_starts_with($src, "//")) {
        return $base["scheme"] . ":" . $src;
    }

    $root = $base["scheme"] . "://" . $base["host"];

    if (isset($base["port"])) {
        $root .= ":" . $base["port"];
    }

    if (str_starts_with($src, "/")) {
        return $root . $src;
    }

    $path = $base["path"] ?? "/";
    $directory = rtrim(dirname($path), "/");

    return $root . $directory . "/" . $src;
}

$url = $_GET["url"] ?? "";

if (!$url) {
    answer(400, ["error" => "Informe uma URL para análise."]);
}

if (!filter_var($url, FILTER_VALIDATE_URL)) {
    answer(400, ["error" => "A URL informada não é válida."]);
}

$urlParts = parse_url($url);
$scheme = $urlParts["scheme"] ?? "";
$host = $urlParts["host"] ?? "";

if (!in_array($scheme, ["http", "https"], true)) {
    answer(400, ["error" => "Use uma URL HTTP ou HTTPS."]);
}

if (!$host || !isPublicIp($host)) {
    answer(400, ["error" => "Esse endereço não pode ser analisado."]);
}

$curl = curl_init($url);

curl_setopt_array($curl, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_CONNECTTIMEOUT => 8,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_USERAGENT => "AcessaDev ALT Checker/1.0",
    CURLOPT_HTTPHEADER => [
        "Accept: text/html,application/xhtml+xml"
    ]
]);

$html = curl_exec($curl);
$statusCode = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
$contentType = (string) curl_getinfo($curl, CURLINFO_CONTENT_TYPE);
$curlError = curl_error($curl);

curl_close($curl);

if ($html === false) {
    answer(400, [
        "error" => "Não foi possível acessar esse site: " . $curlError
    ]);
}

if ($statusCode < 200 || $statusCode >= 300) {
    answer(400, [
        "error" => "O site respondeu com o erro " . $statusCode . "."
    ]);
}

if (!str_contains($contentType, "text/html")) {
    answer(400, [
        "error" => "O endereço informado não parece ser uma página HTML."
    ]);
}

libxml_use_internal_errors(true);

$document = new DOMDocument();
$document->loadHTML(
    mb_convert_encoding($html, "HTML-ENTITIES", "UTF-8")
);

$images = [];

foreach ($document->getElementsByTagName("img") as $index => $image) {
    $src = trim($image->getAttribute("src"));
    $hasAltAttribute = $image->hasAttribute("alt");
    $alt = trim($image->getAttribute("alt"));
    $imageUrl = resolveUrl($src, $url);

    $fileName = "imagem-" . ($index + 1);

    if ($imageUrl) {
        $imagePath = parse_url($imageUrl, PHP_URL_PATH);
        $possibleName = basename($imagePath ?: "");

        if ($possibleName) {
            $fileName = $possibleName;
        }
    }

    $images[] = [
        "name" => $fileName,
        "src" => $imageUrl,
        "alt" => $alt,
        "hasAlt" => $hasAltAttribute && $alt !== ""
    ];
}

answer(200, ["images" => $images]);