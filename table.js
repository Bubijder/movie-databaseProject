import { collection, getDocs, getCountFromServer, query, limit, orderBy, startAfter, endBefore, limitToLast } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { db } from "./config.js";

const $ = (id) => document.getElementById(id);
function createTableRow(data,movieId) {
    return `
        <tr data-id="${movieId}" style="color:white">
            <td>${data.displayName}</td> 
            <td>${data.director}</td>
            <td>${data.genres}</td>
            <td>${data.release_date}</td>
            <td>${data.rating}</td>
            <td>${data.personalRating}</td>
        </tr>`;
}

let currentPage = 1;
let totalMovies = 0;
let totalPages = 1;
let firstDoc = null;
let lastDoc = null;
let moviesRef = null;
let sortingParameter = 'title';
let orderChoice = 'asc';

function createTable(moviesQuery){
    const movTableBody = document.getElementById('movTableBody');
    movTableBody.innerHTML = '';

    let allRows = '';
    moviesQuery.forEach((movie) => {
        allRows += createTableRow(movie.data(),movie.id);
    });
    movTableBody.insertAdjacentHTML("beforeend", allRows);
}

export function updateTableFooter(){
    $('tablePageNumber').textContent = currentPage;
    $('totalMoviesTable').textContent = totalMovies;
    $('tableMaxPage').textContent = totalPages;

    $('tableLowerNumber').textContent = totalMovies === 0 ? 0 : (currentPage - 1) * 10 + 1;
    $('tableHigherNumber').textContent = Math.min(currentPage * 10,totalMovies);
}

async function renderPage(movieQuery){
    const movieSnap = await getDocs(movieQuery);
    if(movieSnap.empty) return false;
    firstDoc = movieSnap.docs[0];
    lastDoc = movieSnap.docs[movieSnap.docs.length - 1];
    createTable(movieSnap);
    return true;
}

async function loadFirstPage(){
    const firstQuery = query(moviesRef,
        orderBy(sortingParameter,orderChoice), //sa fac dupa add time prob mai tarziu
        limit(10),
    );
    const loaded = await renderPage(firstQuery);
    if(!loaded)
        console.log('sa pui ca zice -> tabel gol');
}

export async function initMovieTable(userId){
    moviesRef = collection(db,'users',userId,'movies');
    currentPage = 1;
    firstDoc = null;
    lastDoc = null;
    sortingParameter = $('sortingChoice').value;
    orderChoice = $('orderChoice').value;

    const countSnap = await getCountFromServer(moviesRef);
    totalMovies = countSnap.data().count;
    totalPages = Math.max(1,Math.ceil(totalMovies/10));

    $('previousTablePage').onclick = async () =>{
        if(currentPage === 1) return;
        const previousQuery = query(moviesRef,
            orderBy(sortingParameter,orderChoice),
            limitToLast(10),
            endBefore(firstDoc),
        );
        await renderPage(previousQuery);
        currentPage--;
        updateTableFooter();
    };
    $('nextTablePage').onclick = async () =>{
        if(currentPage === totalPages) return;
        const nextQuery = query(moviesRef,
            orderBy(sortingParameter,orderChoice),
            limit(10),
            startAfter(lastDoc),
        );
        await renderPage(nextQuery);
        currentPage++;
        updateTableFooter();
    };
    updateTableFooter();
    await loadFirstPage();
}
