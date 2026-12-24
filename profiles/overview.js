import { initMovieTable } from "../table.js";
import { doc, setDoc, getDoc, getDocs, collection, query, where, updateDoc, increment, serverTimestamp, writeBatch, deleteDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { db, auth, WORKER_URL } from "../config.js";

const $ = (id) => document.getElementById(id);

// verificare login

let userFavorites = [];
let userWorst = null;
let currentUserId = null;
let username = null;

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.replace('../login/login.html');
        return;
    }

    try {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        const userInfo = userSnap.exists() ? userSnap.data() : null;
        const accountInfo = userInfo?.accountInfo;

        const isApproved = accountInfo?.approved === true;
        const hasUsername = Boolean(accountInfo?.username);

        if (!isApproved || !hasUsername) {
            window.location.replace('../login/login.html');
            return;
        }

        username = accountInfo.username;
        currentUserId = user.uid;
        await initMovieTable(currentUserId);
        loadUserInfo(userInfo);
        userFavorites = userInfo.favorites || [];
        userWorst = userInfo?.worst;
        renderFavorites();
        document.body.hidden = false;
    } catch (error) {
        console.error('Eroare la verificarea sesiunii:', error);
        //window.location.replace('login.html');
    }
});

// buton de sign out

$('signOutButton').addEventListener('click', async () => {
    await signOut(auth);
});

// sectiune profil

function loadUserInfo(userData) {
    $('displayName').textContent = userData.accountInfo.displayName;
    $('userAvatar').textContent = userData.accountInfo.displayName.slice(0, 1).toUpperCase();
    $('username').textContent = userData.accountInfo.username;
    $('profilePeriod').textContent = `logging since ${userData.accountInfo.createdAt.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    $('movieCount').textContent = userData.statistics.moviesWatched;
    $('hoursCount').textContent = Math.floor((userData.statistics.minutesWatched) / 60);
    const sum = Number(userData.statistics.sumPersonalRatings);
    const watched = Number(userData.statistics.moviesWatched);
    $('averageUserRating').textContent = watched ? (sum / watched).toFixed(2) : '0.00';
}

// buton de adaugare filme
let selectedMovie = null;
let searchWithYear = false;

$('movieButton').addEventListener('click', () => {
    $('movieDialog').showModal();
});

$('movieSearchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    searchMovie();
});

async function searchMovie() {
    const movieName = $('movieInput').value.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!movieName) return;

    const year = searchWithYear ? $('yearInput').value.trim() : '';

    const q = query(collection(db, 'movies'), where('title', '==', movieName))
    const movieSnap = await getDocs(q);
    if (!movieSnap.empty) {
        const matchedMovie = year ? movieSnap.docs.find((m) => m.data().release_date === year) : movieSnap.docs[0];
        if (matchedMovie) {
            console.log('Am gasit filmul.');
            selectedMovie = matchedMovie.data();
            movieCheck(selectedMovie, matchedMovie.id);
            return;
        }
    }

    console.log('Nu am gasit filmul.');
    const encodedName = encodeURIComponent(movieName);
    const url = year
        ? `${WORKER_URL}?title=${encodedName}&year=${encodeURIComponent(year)}&withYear=true`
        : `${WORKER_URL}?title=${encodedName}&withYear=false`;
    const fetchedMovie = await fetch(url);
    const fetchedData = await fetchedMovie.json();

    if (fetchedData.Response === 'False') {
        selectedMovie = null;
        return;
    }

    selectedMovie = {
        director: fetchedData.Director,
        displayName: fetchedData.Title,
        genres: fetchedData.Genre,
        title: fetchedData.Title.toLowerCase(),
        rating: Number(fetchedData.imdbRating),
        release_date: fetchedData.Released.split(' ')[2],
        runtime: parseInt(fetchedData.Runtime, 10),
        posterURL: fetchedData.Poster,
        timeLogged: serverTimestamp(),
    };
    const movieRef = doc(db, 'movies', fetchedData.imdbID);
    await setDoc(movieRef, selectedMovie);
    movieCheck(selectedMovie, fetchedData.imdbID);
}

function movieCheck(movieData, id) {
    $('searchSectionDialog').hidden = true;
    $('dialogSearchInfo').hidden = false;
    $('searchPoster').innerHTML = `<img src="${movieData.posterURL}"></img>`;
    $('searchTitle').textContent = movieData.displayName;
    $('dialogRelease').textContent = movieData.release_date;
    $('dialogGenres').textContent = movieData.genres;
    $('dialogDirector').textContent = movieData.director;
    $('dialogScore').textContent = movieData.rating;

    $('confirmMovie').onclick = async () => {
        document.querySelector('.confirmSection > h3').textContent = '';
        const userMovieRef = doc(db, 'users', currentUserId, 'movies', id);
        const userMovieSnap = await getDoc(userMovieRef);
        if (userMovieSnap.exists()) {
            $('dialogErrorMessage').textContent = 'This movie is already logged.';
            return;
        }
        $('movieConfirmButtons').hidden = true;
        $('scoreSection').hidden = false;
        $('scoreInput').onkeydown = async (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();

                const batch = writeBatch(db);
                const userRef = doc(db, 'users', currentUserId);
                batch.set(userMovieRef, {
                    ...movieData,
                    personalRating: Number($('scoreInput').value),
                    addedAt: serverTimestamp(),
                });
                batch.update(userRef, {
                    'statistics.moviesWatched': increment(1),
                    'statistics.minutesWatched': increment(movieData.runtime),
                    'statistics.sumPersonalRatings': increment($('scoreInput').value),
                });
                await batch.commit();
                await initMovieTable(currentUserId);
                await refreshUserStats();
                $('movieDialog').close();
            }
        };
    };

    $('scoreInput').addEventListener('input', () => {
        $('selectedRating').textContent = $('scoreInput').value;
    });

    $('rejectMovie').onclick = () => {
        const previousTitle = $('movieInput').value;
        resetDialog();
        $('movieInput').value = previousTitle;
        $('yearInput').hidden = false;
        $('yearInput').focus();
        searchWithYear = true;
    };
}

function resetDialog() {
    document.querySelector('.confirmSection > h3').textContent = 'Is this your movie?';
    $('searchSectionDialog').hidden = false;
    $('dialogSearchInfo').hidden = true;
    $('movieConfirmButtons').hidden = false;
    $('movieInput').value = '';
    $('yearInput').value = '';
    $('movieScoreForm').reset();
    $('selectedRating').textContent = 5;
    $('scoreSection').hidden = true;
    $('dialogErrorMessage').textContent = '';
    $('searchPoster').innerHTML = '';
    $('yearInput').hidden = true;
    searchWithYear = false;
}

$('movieDialog').addEventListener('close', () => {
    resetDialog();
});


async function refreshUserStats() {
    const userSnap = await getDoc(doc(db, 'users', currentUserId));
    loadUserInfo(userSnap.data());
}

// modal pentru editare entry film

let selectedEditMovie = null;

$('movTableBody').addEventListener('click', async (e) => {
    const row = e.target.closest('tr');
    if (!row) return;

    const movieId = row.dataset.id;
    const movieRef = doc(db, 'users', currentUserId, 'movies', movieId);
    const movieSnap = await getDoc(movieRef);

    const movieData = movieSnap.data();
    selectedEditMovie = { id: movieId, ref: movieRef, data: movieData };
    const currentRating = Number(movieData.personalRating);

    $('movieTitleEdit').textContent = movieData.displayName;
    $('editScoreInput').value = currentRating;
    $('selectedEditScore').textContent = currentRating;
    $('movieEntryEdit').showModal();
    checkEntryActions(selectedEditMovie.id);
});

function checkEntryActions(movieId) {
    let isFavorite = false;
    userFavorites.forEach((favorite) => {
        if (movieId === favorite.id) isFavorite = true;
    });
    if (isFavorite) {
        $('addFavoriteAction').hidden = true;
        $('removeFavoriteAction').hidden = false;
    }
    else if (userFavorites.length === 3) {
        $('removeFavoriteAction').hidden = true;
        $('addFavoriteAction').hidden = true;
    }
    else {
        $('addFavoriteAction').hidden = false;
        $('removeFavoriteAction').hidden = true;
    }

    const isWorst = userWorst?.id === movieId;
    if (isWorst) {
        $('removeWorstAction').hidden = false;
        $('addWorstAction').hidden = true;
    }
    else {
        $('removeWorstAction').hidden = true;
        $('addWorstAction').hidden = false;
    }
}

$('movieEntryEdit').addEventListener('close', () => {
    $('editSection').hidden = true;
    selectedEditMovie = null;
});

$('editAction').onclick = () => {
    $('editSection').hidden = false;
};

$('editScoreInput').oninput = (e) => {
    $('selectedEditScore').textContent = e.target.value;
};

$('editScoreForm').onsubmit = async (e) => {
    e.preventDefault();
    const newRating = Number($('editScoreInput').value);
    const oldRating = Number(selectedEditMovie.data.personalRating);
    const ratingDifference = newRating - oldRating;
    await updateDoc(selectedEditMovie.ref, {
        personalRating: Number(newRating),
    });
    if (ratingDifference !== 0) {
        await updateDoc(doc(db, 'users', currentUserId), {
            'statistics.sumPersonalRatings': increment(ratingDifference),
        });
        await refreshUserStats();
    }
    await initMovieTable(currentUserId);
    $('movieEntryEdit').close();
};

$('addFavoriteAction').onclick = async () => {
    if (userFavorites.length === 3) {
        console.log('maxim atins. Sa faci un warning message'); // ATENTIE ATENTIE ATENTIE
        return;
    }
    const updatedFavorites = [
        ...userFavorites,
        {
            id: selectedEditMovie.id,
            displayName: selectedEditMovie.data.displayName,
            posterURL: selectedEditMovie.data.posterURL,
        },
    ];
    await updateDoc(doc(db, 'users', currentUserId), {
        favorites: updatedFavorites,
    });
    userFavorites = updatedFavorites;
    $('movieEntryEdit').close();
    renderFavorites();
};

$('removeFavoriteAction').onclick = async () => {
    const updatedFavorites = userFavorites.filter((fav) => fav.id !== selectedEditMovie.id);
    await updateDoc(doc(db, 'users', currentUserId), {
        favorites: updatedFavorites,
    });
    userFavorites = updatedFavorites;
    $('movieEntryEdit').close();
    renderFavorites();
};

$('addWorstAction').onclick = async () => {
    const updatedWorst = {
        id: selectedEditMovie.id,
        displayName: selectedEditMovie.data.displayName,
        posterURL: selectedEditMovie.data.posterURL,
    }
    await updateDoc(doc(db, 'users', currentUserId), {
        worst: updatedWorst,
    });
    userWorst = updatedWorst;
    $('movieEntryEdit').close();
    renderFavorites();
}

$('removeWorstAction').onclick = async () => {
    await updateDoc(doc(db, 'users', currentUserId), {
        worst: null,
    });
    userWorst = null;
    $('movieEntryEdit').close();
    renderFavorites();
}

$('removeEntryAction').onclick = async () => {
    const userRef = doc(db, 'users', currentUserId);
    await updateDoc(userRef, {
        'statistics.minutesWatched': increment(selectedEditMovie.data.runtime * -1),
        'statistics.moviesWatched': increment(-1),
        'statistics.sumPersonalRatings': increment(selectedEditMovie.data.personalRating * -1),
    });

    const wasFavorite = userFavorites.some((fav) => fav.id === selectedEditMovie.id);
    if (wasFavorite) {
        userFavorites = userFavorites.filter((fav) => fav.id !== selectedEditMovie.id);
    }

    const wasWorst = userWorst?.id === selectedEditMovie.id;
    if (wasWorst) {
        userWorst = null;
    }

    renderFavorites();
    await deleteDoc(selectedEditMovie.ref);
    await refreshUserStats();
    await initMovieTable(currentUserId);
    $('movieEntryEdit').close();
}


function renderFavorites() {
    const posterSlots = document.querySelectorAll('#favoritesGrid .posterSlot');
    posterSlots.forEach((slot, index) => {
        const movie = userFavorites[index];
        if (movie) {
            slot.innerHTML = `<img src="${movie.posterURL}"></img>`;
        }
        else {
            slot.innerHTML = '';
        }
    });
    if (userWorst) {
        $('worstMovie').innerHTML = `<img src="${userWorst.posterURL}"></img>`
    }
    else {
        $('worstMovie').innerHTML = '';
    }
}

// visit others section

$('visitButton').addEventListener('click', async () => {
    $('profileLinks').innerHTML = '';
    const profilesQuery = query(
        collection(db, 'users'),
        where('accountInfo.approved', '==', true)
    );
    const profilesSnap = await getDocs(profilesQuery);
    let linksHtml = '';
    if (profilesSnap.size === 1)
        return;
    profilesSnap.forEach((profile) => {
        if (profile.id !== currentUserId) {
            if (!profile.data().accountInfo?.displayName) return;
            linksHtml += ` 
                <a class="visitProfileCard" href="../visit/visitProfile.html?uid=${profile.id}">
                    <div>
                        ${profile.data().pfpURL ? `<span></span>` : `<span class="smallerAvatarCircle">${profile.data().accountInfo.displayName.slice(0, 1).toUpperCase()}</span>`}
                    </div>
                    <div>
                        <p>${profile.data().accountInfo.displayName}</p>
                        <p>@${profile.data().accountInfo.username}</p>
                    </div>
                </a>
            `;
        }
    });
    $('profileLinks').insertAdjacentHTML('beforeend', linksHtml);
    visitDialog.showModal();
});

// select section
let sortingParameter = 'title';

$('sortingChoice').addEventListener('change', () => {
    initMovieTable(currentUserId);
});

$('orderChoice').addEventListener('change', () => {
    initMovieTable(currentUserId);
});
