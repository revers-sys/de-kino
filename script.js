const API_KEY = "e6de1011286ec11432b4dfb9a550bfbb";
const BASE_URL = "https://api.themoviedb.org/3";
const IMG_URL = "https://image.tmdb.org/t/p/w500";
const IMG_URL_LARGE = "https://image.tmdb.org/t/p/w780";

let currentMode = "topMovies";
let currentQuery = "";
let currentGenre = null;
let currentType = "movie";
let allGenres = [];
let favorites = [];
let currentSort = "popularity";
let yearFrom = null;
let yearTo = null;
let allMoviesCache = [];
let isAdult = false;
let userAge = 0;

function checkAgeVerification() {
    const ageVerified = localStorage.getItem('ageVerified');
    if (!ageVerified) {
        showAgeModal();
        return false;
    }
    userAge = parseInt(localStorage.getItem('userAge')) || 0;
    isAdult = userAge >= 16;
    return true;
}

function showAgeModal() {
    const modal = document.getElementById('ageModal');
    if (modal) {
        modal.classList.add('visible');
    }
}

function hideAgeModal() {
    const modal = document.getElementById('ageModal');
    if (modal) {
        modal.classList.remove('visible');
    }
}

function setAgeVerification(age) {
    localStorage.setItem('ageVerified', 'true');
    localStorage.setItem('userAge', age.toString());
    userAge = age;
    isAdult = age >= 16;
    hideAgeModal();
}

function initTheme() {
    const themeToggle = document.getElementById('themeToggle');
    const themeIcon = document.getElementById('themeIcon');
    const html = document.documentElement;

    if (!themeToggle) return;

    const savedTheme = localStorage.getItem('theme') || 'light';
    html.setAttribute('data-theme', savedTheme);
    updateThemeButton(savedTheme);

    themeToggle.addEventListener('click', () => {
        const currentTheme = html.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

        html.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeButton(newTheme);
    });

    function updateThemeButton(theme) {
        themeIcon.textContent = theme === 'light' ? '🌙' : '☀️';
    }
}

function loadFavorites() {
    const saved = localStorage.getItem("movieFavorites");
    if (saved) {
        favorites = JSON.parse(saved);
    }
}

function saveFavorites() {
    localStorage.setItem("movieFavorites", JSON.stringify(favorites));
}

function isFavorite(id, type) {
    for (let i = 0; i < favorites.length; i++) {
        if (favorites[i].id === id && favorites[i].type === type) {
            return true;
        }
    }
    return false;
}

function toggleFavorite(movie, type) {
    const index = favorites.findIndex(function(item) {
        return item.id === movie.id && item.type === type;
    });

    if (index === -1) {
        favorites.push({
            id: movie.id,
            type: type,
            title: movie.title || movie.name,
            poster_path: movie.poster_path,
            release_date: movie.release_date || movie.first_air_date,
            vote_average: movie.vote_average
        });
    } else {
        favorites.splice(index, 1);
    }

    saveFavorites();
}

const moviesGrid = document.querySelector("#moviesGrid");
const searchInput = document.querySelector("#searchInput");
const searchBtn = document.querySelector("#searchBtn");
const topMoviesBtn = document.querySelector("#topMoviesBtn");
const topTvBtn = document.querySelector("#topTvBtn");
const animeBtn = document.querySelector("#animeBtn");
const genresBtn = document.querySelector("#genresBtn");
const genresFilter = document.querySelector("#genresFilter");
const genresList = document.querySelector("#genresList");
const movieTypeBtn = document.querySelector("#movieTypeBtn");
const tvTypeBtn = document.querySelector("#tvTypeBtn");
const animeTypeBtn = document.querySelector("#animeTypeBtn");
const resultsInfo = document.querySelector("#resultsInfo");
const modal = document.querySelector("#modal");
const modalBody = document.querySelector("#modalBody");
const modalClose = document.querySelector("#modalClose");
const favoritesBtn = document.querySelector("#favoritesBtn");

async function fetchData(endpoint) {

    const separator = endpoint.includes("?") ? "&" : "?";

    const url =
        BASE_URL +
        endpoint +
        separator +
        "api_key=" + API_KEY +
        "&language=uk-UA" +
        "&include_adult=" + (isAdult ? "true" : "false");

    const response = await fetch(url);
    const data = await response.json();

    return data;
}

async function loadGenres() {
    const movieGenres = await fetchData("/genre/movie/list");
    const tvGenres = await fetchData("/genre/tv/list");

    allGenres = {
        movie: movieGenres.genres,
        tv: tvGenres.genres,
        anime: tvGenres.genres
    };

    renderGenres();
}

function renderGenres() {
    const genres = allGenres[currentType] || allGenres.tv;
    let html = "";

    for (let i = 0; i < genres.length; i++) {
        const genre = genres[i];
        const activeClass = currentGenre === genre.id ? "active" : "";
        html = html + '<button class="genre-btn ' + activeClass + '" data-id="' + genre.id + '">' + genre.name + '</button>';
    }

    genresList.innerHTML = html;

    const genreBtns = document.querySelectorAll(".genre-btn");
    for (let i = 0; i < genreBtns.length; i++) {
        genreBtns[i].addEventListener("click", function() {
            const genreId = parseInt(this.getAttribute("data-id"));
            selectGenre(genreId);
        });
    }
}

function selectGenre(genreId) {
    if (currentGenre === genreId) {
        currentGenre = null;
    } else {
        currentGenre = genreId;
    }

    renderGenres();
    loadMoviesByGenre();
}

async function loadMoviesByGenre() {
    showLoading();

    const pagesToLoad = userAge < 16 ? 8 : 3;

    const pagePromises = [];
    for (let page = 1; page <= pagesToLoad; page++) {
        let endpoint = "";
        if (currentType === "anime") {
            if (currentGenre) {
                endpoint = "/discover/tv?with_genres=" + currentGenre + "&with_origin_country=JP&page=" + page;
            } else {
                endpoint = "/discover/tv?with_genres=16&with_origin_country=JP&page=" + page;
            }

            if (userAge < 16) {
                endpoint += "&certification_country=US&certification.lte=TV-14";
            }
        } else {
            if (currentGenre) {
                endpoint = "/discover/" + currentType + "?with_genres=" + currentGenre + "&page=" + page;
            } else {
                endpoint = "/" + currentType + "/popular?page=" + page;
            }

            if (userAge < 16) {
                if (currentType === "movie") {
                    if (endpoint.includes("discover")) {
                        endpoint += "&certification_country=US&certification.lte=PG-13";
                    } else {
                        endpoint = "/discover/movie?certification_country=US&certification.lte=PG-13&sort_by=popularity.desc&page=" + page;
                    }
                } else {
                    if (endpoint.includes("discover")) {
                        endpoint += "&certification_country=US&certification.lte=TV-14";
                    } else {
                        endpoint = "/discover/tv?certification_country=US&certification.lte=TV-14&sort_by=popularity.desc&page=" + page;
                    }
                }
            }
        }

        pagePromises.push(fetchData(endpoint));
    }

    const results = await Promise.all(pagePromises);
    let allResults = [];
    for (const data of results) {
        allResults = allResults.concat(data.results);
    }

    allResults = allResults.slice(0, 100);

    const genreName = getGenreName(currentGenre);
    if (currentGenre) {
        if (currentType === "anime") {
            resultsInfo.innerText = "Топ аніме жанру: " + genreName;
        } else {
            resultsInfo.innerText = currentType === "movie" ? "Фільми жанру: " + genreName : "Серіали жанру: " + genreName;
        }
    } else {
        if (currentType === "anime") {
            resultsInfo.innerText = "Топ популярного аніме";
        } else {
            resultsInfo.innerText = currentType === "movie" ? "Популярні фільми" : "Популярні серіали";
        }
    }

    renderMovies(allResults);
}

function getGenreName(genreId) {
    if (!genreId) return "";

    const genres = allGenres[currentType];
    for (let i = 0; i < genres.length; i++) {
        if (genres[i].id === genreId) {
            return genres[i].name;
        }
    }
    return "";
}

async function loadTopMovies() {
    showLoading();

    currentMode = "topMovies";
    currentGenre = null;

    const pagesToLoad = userAge < 16 ? 8 : 5;

    const pagePromises = [];
    for (let page = 1; page <= pagesToLoad; page++) {
        let endpoint = "/movie/popular?page=" + page;

        if (userAge < 16) {
            endpoint = "/discover/movie?certification_country=US&certification.lte=PG-13&sort_by=popularity.desc&page=" + page;
        }

        pagePromises.push(fetchData(endpoint));
    }

    const results = await Promise.all(pagePromises);
    let allResults = [];
    for (const data of results) {
        allResults = allResults.concat(data.results);
    }

    allResults.sort((a, b) => b.popularity - a.popularity);

    const finalMovies = allResults.slice(0, 100);

    resultsInfo.innerText = "Топ популярних фільмів";

    renderMovies(finalMovies);
}

async function loadTopTv() {
    showLoading();
    currentMode = "topTv";
    currentGenre = null;

    const pagesToLoad = userAge < 16 ? 8 : 5;

    const pagePromises = [];
    for (let page = 1; page <= pagesToLoad; page++) {
        let endpoint = "/tv/popular?page=" + page;

        if (userAge < 16) {
            endpoint = "/discover/tv?certification_country=US&certification.lte=TV-14&sort_by=popularity.desc&page=" + page;
        }

        pagePromises.push(fetchData(endpoint));
    }

    const results = await Promise.all(pagePromises);
    let allResults = [];
    for (const data of results) {
        allResults = allResults.concat(data.results);
    }

    allResults = allResults.slice(0, 100);

    resultsInfo.innerText = "Топ популярних серіалів";
    renderMovies(allResults);
}

async function loadAnime() {
    showLoading();
    currentMode = "anime";
    currentGenre = null;

    const pagesToLoad = userAge < 16 ? 8 : 5;

    const pagePromises = [];
    for (let page = 1; page <= pagesToLoad; page++) {
        let endpoint = "/discover/tv?with_genres=16&with_origin_country=JP&sort_by=popularity.desc&page=" + page;

        if (userAge < 16) {
            endpoint += "&certification_country=US&certification.lte=TV-14";
        }

        pagePromises.push(fetchData(endpoint));
    }

    const results = await Promise.all(pagePromises);
    let allResults = [];
    for (const data of results) {
        allResults = allResults.concat(data.results);
    }

    allResults = allResults.slice(0, 100);

    resultsInfo.innerText = "Топ аніме";
    renderMovies(allResults);
}

async function searchMovies(query) {
    showLoading();
    currentMode = "search";
    currentQuery = query;

    const movieData = await fetchData("/search/movie?query=" + encodeURIComponent(query));
    const tvData = await fetchData("/search/tv?query=" + encodeURIComponent(query));

    let results = movieData.results;

    for (let i = 0; i < tvData.results.length; i++) {
        tvData.results[i].media_type = "tv";
        results.push(tvData.results[i]);
    }

    const totalResults = movieData.total_results + tvData.total_results;
    resultsInfo.innerText = "Результати пошуку для \"" + query + "\": " + totalResults + " знайдено";

    if (results.length === 0) {
        showEmpty("На жаль, нічого не знайдено за запитом \"" + query + "\"");
    } else {
        renderMovies(results);
    }
}

async function renderMovies(movies) {
    if (currentMode !== "favorites") {
        allMoviesCache = [...movies];
    }

    let html = "";

    if (movies.length === 0) {
        showEmpty("Нічого не знайдено");
        return;
    }

    let filteredMovies = [];

    if (userAge < 16) {
        showLoading();

        const blockedKeywords = [
            'порно', 'porn', 'sex', 'секс', 'еротик', 'erotic', 'xxx',
            'німфоманка', 'nympho', 'лолита', 'lolita', '18+', 'дорослі'
        ];

        const candidates = [];
        for (let i = 0; i < movies.length && candidates.length < 100; i++) {
            const movie = movies[i];

            if (movie.adult) continue;

            const title = (movie.title || movie.name || '').toLowerCase();
            const hasBlockedWord = blockedKeywords.some(keyword => title.includes(keyword.toLowerCase()));
            if (hasBlockedWord) continue;

            const matureGenres = [27, 53, 80];
            if (movie.genre_ids && movie.genre_ids.some(id => matureGenres.includes(id))) {
                continue;
            }

            candidates.push(movie);
        }

        const batchSize = 15;
        for (let i = 0; i < candidates.length && filteredMovies.length < 50; i += batchSize) {
            const batch = candidates.slice(i, i + batchSize);

            const ratingPromises = batch.map(movie => {
                const movieType = movie.media_type || (movie.first_air_date ? "tv" : "movie");
                return getMovieAgeRating(movie.id, movieType).then(rating => ({
                    movie: movie,
                    rating: rating
                }));
            });

            const results = await Promise.all(ratingPromises);

            for (const result of results) {
                if (result.rating >= 0 && result.rating < 16) {
                    filteredMovies.push(result.movie);
                }
            }
        }
    } else {
        filteredMovies = movies;
    }

    if (filteredMovies.length === 0) {
        showEmpty("Нічого не знайдено");
        return;
    }

    filteredMovies = filteredMovies.filter(movie => {
        return movie.vote_average && movie.vote_average >= 6.5;
    });

    for (let i = 0; i < filteredMovies.length; i++) {
        const movie = filteredMovies[i];
        const title = movie.title || movie.name;
        const date = movie.release_date || movie.first_air_date || "";
        const year = date ? date.substring(0, 4) : "N/A";
        const rating = movie.vote_average ? movie.vote_average.toFixed(1) : "N/A";
        const poster = movie.poster_path ? IMG_URL + movie.poster_path : "https://via.placeholder.com/500x750?text=No+Poster";
        const mediaType = movie.media_type || (movie.first_air_date ? "tv" : "movie");
        const isLiked = isFavorite(movie.id, mediaType);
        const likedClass = isLiked ? "liked" : "";

        html = html + '<div class="movie-card" data-id="' + movie.id + '" data-type="' + mediaType + '">';
        html = html + '<button class="like-btn ' + likedClass + '" data-id="' + movie.id + '" data-type="' + mediaType + '" data-movie="' + encodeURIComponent(JSON.stringify(movie)) + '">♡</button>';
        html = html + '<img class="movie-poster" src="' + poster + '" alt="' + title + '">';
        html = html + '<div class="movie-info">';
        html = html + '<p class="movie-title">' + title + '</p>';
        html = html + '<div class="movie-meta">';
        html = html + '<span class="movie-year">' + year + '</span>';
        html = html + '<span class="movie-rating"><span class="star">★</span>' + rating + '</span>';
        html = html + '</div>';
        html = html + '</div>';
        html = html + '</div>';
    }

    moviesGrid.innerHTML = html;

    const cards = document.querySelectorAll(".movie-card");
    for (let i = 0; i < cards.length; i++) {
        cards[i].addEventListener("click", function(event) {
            if (event.target.classList.contains("like-btn")) {
                return;
            }
            const id = this.getAttribute("data-id");
            const type = this.getAttribute("data-type");
            openModal(id, type);
        });
    }

    const likeBtns = document.querySelectorAll(".like-btn");
    for (let i = 0; i < likeBtns.length; i++) {
        likeBtns[i].addEventListener("click", function(event) {
            event.stopPropagation();
            const movieData = JSON.parse(decodeURIComponent(this.getAttribute("data-movie")));
            const type = this.getAttribute("data-type");
            toggleFavorite(movieData, type);

            if (this.classList.contains("liked")) {
                this.classList.remove("liked");
                this.innerText = "♡";
            } else {
                this.classList.add("liked");
                this.innerText = "❤";
            }

            if (currentMode === "favorites") {
                showFavorites();
            }
        });
    }
}

async function getMovieAgeRating(id, type) {
    try {
        if (type === "movie") {
            const releaseDatesData = await fetchData("/" + type + "/" + id + "/release_dates");
            if (releaseDatesData && releaseDatesData.results) {
                const usRelease = releaseDatesData.results.find(r => r.iso_3166_1 === "US");
                const anyRelease = releaseDatesData.results.find(r => r.release_dates && r.release_dates.length > 0);
                const releaseInfo = usRelease || anyRelease;

                if (releaseInfo && releaseInfo.release_dates && releaseInfo.release_dates.length > 0) {
                    const cert = releaseInfo.release_dates[0].certification;
                    if (cert) {
                        return getAgeRatingNumeric(cert);
                    }
                }
            }
        } else if (type === "tv") {
            const contentRatingsData = await fetchData("/tv/" + id + "/content_ratings");
            if (contentRatingsData && contentRatingsData.results) {
                const usRating = contentRatingsData.results.find(r => r.iso_3166_1 === "US");
                const anyRating = contentRatingsData.results.find(r => r.rating);
                const ratingInfo = usRating || anyRating;

                if (ratingInfo && ratingInfo.rating) {
                    return getAgeRatingNumeric(ratingInfo.rating);
                }
            }
        }
    } catch (error) {
        return -1;
    }

    return -1;
}

async function openModal(id, type) {
    const data = await fetchData("/" + type + "/" + id);

    if (data.adult && userAge < 16) {
        alert("Цей контент має рейтинг 18+ і недоступний для вашого віку");
        return;
    }

    let releaseDatesData = null;
    let contentRatingsData = null;

    try {
        if (type === "movie") {
            releaseDatesData = await fetchData("/" + type + "/" + id + "/release_dates");
        } else if (type === "tv") {
            contentRatingsData = await fetchData("/tv/" + id + "/content_ratings");
        }
    } catch (error) {

        if (userAge < 16) {
            alert("Цей контент недоступний для вашого віку (рейтинг не визначено)");
            return;
        }
    }

    const title = data.title || data.name;
    const overview = data.overview || "Опис відсутній";
    const date = data.release_date || data.first_air_date || "";
    const year = date ? date.substring(0, 4) : "N/A";
    const rating = data.vote_average ? data.vote_average.toFixed(1) : "N/A";
    const runtime = data.runtime || (data.episode_run_time ? data.episode_run_time[0] : null);
    const poster = data.poster_path ? IMG_URL_LARGE + data.poster_path : "https://via.placeholder.com/500x750?text=No+Poster";

    let ageRating = "Не вказано";
    let ageRatingNumeric = -1;

    if (type === "movie" && releaseDatesData && releaseDatesData.results) {

        const usRelease = releaseDatesData.results.find(r => r.iso_3166_1 === "US");
        const anyRelease = releaseDatesData.results.find(r => r.release_dates && r.release_dates.length > 0);
        const releaseInfo = usRelease || anyRelease;

        if (releaseInfo && releaseInfo.release_dates && releaseInfo.release_dates.length > 0) {
            const cert = releaseInfo.release_dates[0].certification;
            if (cert) {
                ageRating = cert;
                ageRatingNumeric = getAgeRatingNumeric(cert);
            }
        }
    } else if (type === "tv" && contentRatingsData && contentRatingsData.results) {
        const usRating = contentRatingsData.results.find(r => r.iso_3166_1 === "US");
        const anyRating = contentRatingsData.results.find(r => r.rating);
        const ratingInfo = usRating || anyRating;

        if (ratingInfo && ratingInfo.rating) {
            ageRating = ratingInfo.rating;
            ageRatingNumeric = getAgeRatingNumeric(ratingInfo.rating);
        }
    }

    if (userAge < 16) {
        if (ageRatingNumeric === -1) {
            alert("Цей контент недоступний для вашого віку (рейтинг не визначено)");
            return;
        }
        if (ageRatingNumeric >= 16) {
            alert("Цей контент має рейтинг " + convertAgeRating(ageRating, data.adult) + " і недоступний для вашого віку");
            return;
        }
    }

    const ageRatingUkr = convertAgeRating(ageRating, data.adult);

    const isLiked = isFavorite(data.id, type);
    const likedClass = isLiked ? "liked" : "";
    const likeText = isLiked ? "❤ У вподобаному" : "♡ Додати до вподобаного";

    let genresHtml = "";
    if (data.genres) {
        for (let i = 0; i < data.genres.length; i++) {
            genresHtml = genresHtml + '<span class="modal-genre">' + data.genres[i].name + '</span>';
        }
    }

    let html = '<img class="modal-poster" src="' + poster + '" alt="' + title + '">';
    html = html + '<div class="modal-details">';
    html = html + '<h2 class="modal-title">' + title + '</h2>';
    html = html + '<div class="modal-meta">';
    html = html + '<span class="modal-rating">★ ' + rating + '</span>';
    html = html + '<span>' + year + '</span>';
    if (runtime) {
        html = html + '<span>' + runtime + ' хв</span>';
    }
    if (type === "tv" && data.number_of_seasons) {
        html = html + '<span>' + data.number_of_seasons + ' сезон(ів)</span>';
    }
    html = html + '<span class="modal-age-rating">' + ageRatingUkr + '</span>';
    html = html + '</div>';
    html = html + '<div class="modal-genres">' + genresHtml + '</div>';
    html = html + '<button class="modal-like-btn ' + likedClass + '" id="modalLikeBtn">' + likeText + '</button>';
    html = html + '<p class="modal-overview">' + overview + '</p>';
    html = html + '</div>';

    modalBody.innerHTML = html;
    modal.classList.add("visible");

    const modalLikeBtn = document.querySelector("#modalLikeBtn");
    modalLikeBtn.addEventListener("click", function() {
        toggleFavorite(data, type);
        const isNowLiked = isFavorite(data.id, type);

        if (isNowLiked) {
            this.classList.add("liked");
            this.innerText = "❤ У вподобаному";
        } else {
            this.classList.remove("liked");
            this.innerText = "♡ Додати до вподобаного";
        }

        const cardLikeBtn = document.querySelector('.like-btn[data-id="' + data.id + '"][data-type="' + type + '"]');
        if (cardLikeBtn) {
            if (isNowLiked) {
                cardLikeBtn.classList.add("liked");
                cardLikeBtn.innerText = "❤";
            } else {
                cardLikeBtn.classList.remove("liked");
                cardLikeBtn.innerText = "♡";
            }
        }

        if (currentMode === "favorites") {
            showFavorites();
        }
    });
}

function getAgeRatingNumeric(rating) {
    const ratingMap = {
        "G": 0,
        "PG": 6,
        "PG-13": 13,
        "R": 16,
        "NC-17": 18,
        "TV-Y": 0,
        "TV-Y7": 7,
        "TV-G": 0,
        "TV-PG": 6,
        "TV-14": 14,
        "TV-MA": 18,
        "R-18": 18,
        "R-16": 16,
        "R-13": 13
    };

    return ratingMap[rating] || 0;
}

function convertAgeRating(rating, isAdult) {
    if (isAdult) return "18+";

    const ratingMap = {
        "G": "0+",
        "PG": "6+",
        "PG-13": "13+",
        "R": "16+",
        "NC-17": "18+",
        "NR": "Не вказано",
        "TV-Y": "0+",
        "TV-Y7": "7+",
        "TV-G": "0+",
        "TV-PG": "6+",
        "TV-14": "14+",
        "TV-MA": "18+",
        "R-18": "18+",
        "R-16": "16+",
        "R-13": "13+"
    };

    return ratingMap[rating] || (rating === "Не вказано" ? "Не вказано" : rating);
}

function closeModal() {
    modal.classList.remove("visible");
}

function showLoading() {
    moviesGrid.innerHTML = '<div class="loading">Завантаження...</div>';
}

function showEmpty(message) {
    moviesGrid.innerHTML = '<div class="empty-results">' + message + '</div>';
}

function setActiveNav(activeBtn) {
    const allNavBtns = document.querySelectorAll('.sidebar .filter-section:first-child .filter-option');
    allNavBtns.forEach(btn => btn.classList.remove('active'));
    activeBtn.classList.add('active');
}

function setActiveType(type) {
    currentType = type;

    if (type === "movie") {
        movieTypeBtn.classList.add("active");
        tvTypeBtn.classList.remove("active");
        animeTypeBtn.classList.remove("active");
    } else if (type === "tv") {
        movieTypeBtn.classList.remove("active");
        tvTypeBtn.classList.add("active");
        animeTypeBtn.classList.remove("active");
    } else if (type === "anime") {
        movieTypeBtn.classList.remove("active");
        tvTypeBtn.classList.remove("active");
        animeTypeBtn.classList.add("active");
    }

    currentGenre = null;
    renderGenres();
    loadMoviesByGenre();
}

searchBtn.addEventListener("click", function() {
    const query = searchInput.value.trim();
    if (query.length > 0) {
        genresFilter.classList.remove("visible");
        setActiveNav(searchBtn);
        topMoviesBtn.classList.remove("active");
        topTvBtn.classList.remove("active");
        genresBtn.classList.remove("active");
        searchMovies(query);
    }
});

searchInput.addEventListener("keypress", function(event) {
    if (event.key === "Enter") {
        searchBtn.click();
    }
});

topMoviesBtn.addEventListener("click", function() {
    genresFilter.classList.remove("visible");
    setActiveNav(topMoviesBtn);
    loadTopMovies();
});

topTvBtn.addEventListener("click", function() {
    genresFilter.classList.remove("visible");
    setActiveNav(topTvBtn);
    loadTopTv();
});

animeBtn.addEventListener("click", function() {
    genresFilter.classList.remove("visible");
    setActiveNav(animeBtn);
    loadAnime();
});

genresBtn.addEventListener("click", function() {
    currentMode = "genres";
    setActiveNav(genresBtn);
    genresFilter.classList.toggle("visible");
    if (genresFilter.classList.contains("visible")) {
        loadMoviesByGenre();
    }
});

favoritesBtn.addEventListener("click", function() {
    currentMode = "favorites";
    genresFilter.classList.remove("visible");
    setActiveNav(favoritesBtn);
    showFavorites();
});

function showFavorites() {
    resultsInfo.innerText = "Вподобане: " + favorites.length + " елементів";

    if (favorites.length === 0) {
        showEmpty("У вас ще немає вподобаних фільмів або серіалів");
        return;
    }

    const moviesForRender = [];
    for (let i = 0; i < favorites.length; i++) {
        const fav = favorites[i];
        moviesForRender.push({
            id: fav.id,
            title: fav.title,
            name: fav.title,
            poster_path: fav.poster_path,
            release_date: fav.release_date,
            first_air_date: fav.type === "tv" ? fav.release_date : null,
            vote_average: fav.vote_average,
            media_type: fav.type
        });
    }

    renderMovies(moviesForRender);
}

movieTypeBtn.addEventListener("click", function() {
    setActiveType("movie");
});

tvTypeBtn.addEventListener("click", function() {
    setActiveType("tv");
});

animeTypeBtn.addEventListener("click", function() {
    setActiveType("anime");
});

modalClose.addEventListener("click", closeModal);

modal.addEventListener("click", function(event) {
    if (event.target === modal) {
        closeModal();
    }
});

async function init() {
    initTheme();
    initFilters();
    loadFavorites();
    await loadGenres();

    if (checkAgeVerification()) {
        loadTopMovies();
    } else {

        const ageYesBtn = document.getElementById('ageYesBtn');
        const ageNoBtn = document.getElementById('ageNoBtn');

        if (ageYesBtn) {
            ageYesBtn.addEventListener('click', function() {
                setAgeVerification(16);
                loadTopMovies();
            });
        }

        if (ageNoBtn) {
            ageNoBtn.addEventListener('click', function() {
                setAgeVerification(0);
                loadTopMovies();
            });
        }
    }
}

function initFilters() {

    const applyYearBtn = document.getElementById('applyYearBtn');
    if (applyYearBtn) {
        applyYearBtn.addEventListener('click', function() {
            const yearFromInput = document.getElementById('yearFrom');
            const yearToInput = document.getElementById('yearTo');
            yearFrom = yearFromInput.value ? parseInt(yearFromInput.value) : null;
            yearTo = yearToInput.value ? parseInt(yearToInput.value) : null;

            if (yearFrom || yearTo) {
                loadMoviesByYear();
            }
        });
    }
}

async function loadMoviesByYear() {
    showLoading();

    const fromDate = yearFrom ? yearFrom + "-01-01" : "1900-01-01";
    const toDate = yearTo ? yearTo + "-12-31" : "2026-12-31";

    const pagePromises = [];
    for (let page = 1; page <= 5; page++) {
        let endpoint = "/discover/" + currentType + "?primary_release_date.gte=" + fromDate + "&primary_release_date.lte=" + toDate + "&sort_by=popularity.desc&page=" + page;
        if (currentType === "tv") {
            endpoint = "/discover/tv?first_air_date.gte=" + fromDate + "&first_air_date.lte=" + toDate + "&sort_by=popularity.desc&page=" + page;
        }

        pagePromises.push(fetchData(endpoint));
    }

    const results = await Promise.all(pagePromises);
    let allResults = [];
    for (const data of results) {
        allResults = allResults.concat(data.results);
    }

    const yearText = yearFrom && yearTo ? yearFrom + " - " + yearTo : (yearFrom ? "з " + yearFrom : "до " + yearTo);
    resultsInfo.innerText = "Фільми " + yearText + " року (" + allResults.length + " результатів)";

    renderMovies(allResults);
}

function applySortAndFilter() {
    let movies = [...allMoviesCache];

    if (yearFrom || yearTo) {
        movies = movies.filter(movie => {
            const date = movie.release_date || movie.first_air_date || "";
            const year = date ? parseInt(date.substring(0, 4)) : 0;
            if (yearFrom && year < yearFrom) return false;
            if (yearTo && year > yearTo) return false;
            return true;
        });
    }

    renderMovies(movies);
}

init();