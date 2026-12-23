import { initMovieTable } from "../table.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { db } from "../config.js";

const $ = (id) => document.getElementById(id);

const urlParams = new URLSearchParams(window.location.search);
const visitedUserId = urlParams.get('uid');

const userRef = doc(db,'users',visitedUserId);
const userSnap = await getDoc(userRef);
const userData = userSnap.data();

let userFavorites = userData.favorites || [];
let userWorst = userData?.worst;

console.log(userFavorites);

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

function loadUserInfo(userData) {
    $('displayName').textContent = userData.accountInfo.displayName;
    $('userAvatar').textContent = userData.accountInfo.displayName.slice(0,1).toUpperCase();
    $('username').textContent = userData.accountInfo.username;
    $('profilePeriod').textContent = `logging since ${userData.accountInfo.createdAt.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    $('movieCount').textContent = userData.statistics.moviesWatched;
    $('hoursCount').textContent = Math.floor((userData.statistics.minutesWatched) / 60);
    const sum = Number(userData.statistics.sumPersonalRatings);
    const watched = Number(userData.statistics.moviesWatched);
    $('averageUserRating').textContent = watched ? (sum / watched).toFixed(2) : '0.00';
}

$('sortingChoice').addEventListener('change',()=>{
    initMovieTable(visitedUserId);
});

$('orderChoice').addEventListener('change',()=>{
    initMovieTable(visitedUserId);
});

renderFavorites();
await initMovieTable(visitedUserId);
loadUserInfo(userData);

$('returnButton').addEventListener('click',()=>{
    window.location.replace('../profiles/overview.html');
})