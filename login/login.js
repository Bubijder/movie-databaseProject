import { doc, setDoc, getDoc, getDocs, query, collection, where, updateDoc, serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { auth, db } from "../config.js";

let authentificatedUser = null;
const provider = new GoogleAuthProvider();
const usernameBox = document.getElementById('usernameBox');
const usernameInput = document.getElementById('usernameInput');

onAuthStateChanged(auth, async (user)=>{
    if(user){
        const userRef = doc(db,'users',user.uid);
        const userInfo = await getDoc(userRef);
        if(!userInfo.exists()){
            const newRequest = {
                email: user.email,
                approved: false,
            }
            await setDoc(userRef, {
                accountInfo: newRequest,
                statistics: {
                    moviesWatched: 0,
                    minutesWatched: 0,
                    sumPersonalRatings: 0,
                },
            });
            showStatus(newRequest);
            startTimer();
            return;
        }

        const accountInfo = userInfo.data().accountInfo;

        if(accountInfo.approved === false){
            showStatus(accountInfo);
            startTimer();
            return;
        }
        authentificatedUser = user;
        showStatus(accountInfo);
        if(accountInfo.username)
            window.location.replace('../profiles/overview.html');
        else{
            document.getElementById('timerSection').hidden = true;
            googleLoginBtn.hidden = true;
            usernameBox.hidden = false;
        }
    }
});

usernameBox.addEventListener('submit',async (e)=>{
    e.preventDefault();
    if(!authentificatedUser) return;

    const username = usernameInput.value.trim();
    const errorString = getUsernameError(username);
    if(errorString){
        showUsernameError(errorString);
        return;
    }
    
    const userQuery = query(collection(db,'users'),where('accountInfo.username','==',username));
    const userInfo = await getDocs(userQuery);

    if(!userInfo.empty){
        showUsernameError('Username already exists.');
        return;
    }

    const userRef = doc(db, 'users', authentificatedUser.uid);
    await updateDoc(userRef,{
        'accountInfo.username': username.toLowerCase(),
        'accountInfo.displayName': username,
        'accountInfo.createdAt': serverTimestamp(),
    });
    window.location.replace('../profiles/overview.html');
});

function getUsernameError(username){
    if(username.length < 3){
        return 'Username is too short.';
    }
    if(username.length > 20){
        return 'Username is too long.';
    }
    if(!/^[a-zA-Z0-9]+$/.test(username)){
        return 'Only letters and numbers are allowed.';
    }
    return null;
}

 const errorMessage = document.getElementById('inputMessage');

function showUsernameError(string){
    errorMessage.textContent = string;
    errorMessage.classList.remove('normalMessage');
    errorMessage.classList.add('errorMessage');
}

const googleLoginBtn = document.getElementById('googleLoginBtn');
googleLoginBtn.addEventListener('click', async ()=>{
    try{
        await signInWithPopup(auth,provider);
    } catch (error){
        console.log('grr'); 
    }
});

function showStatus(accessInfo){
    document.getElementById('secondPart').style.display = 'flex';
    document.getElementById('firstPart').style.display = 'none';
    const userEmail = document.getElementById('userEmail');
    const whitelistStatus = document.getElementById('whitelistStatus');

    userEmail.textContent = `${accessInfo.email}`;
    const iconStatus = whitelistStatus.querySelector('svg');
    if(accessInfo.approved === false){
        iconStatus.outerHTML = `
            <svg class="denied" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
        `;
        whitelistStatus.querySelector('span').textContent = 'Your account has not been whitelisted yet.'
    }
    else{
        iconStatus.outerHTML = `
            <svg class="approved" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
        `;
        whitelistStatus.querySelector('span').textContent = 'Your account has been whitelisted.'
    }
}

document.getElementById('stopSignProcess').addEventListener('click',async ()=>{
    await signOut(auth);
    window.location.reload();
})

//  

let time = 60;

const minutesTimer = document.getElementById('minutesTimer');
const secondsTimer = document.getElementById('secondsTimer');

function startTimer(){
    setInterval(tick,1000);
}

function tick(){
    time = time - 1;
    if(time == 0)
        window.location.reload();
    minutesTimer.textContent = String(Math.floor(time/60)).padStart(2,'0');
    secondsTimer.textContent = String(time % 60).padStart(2,'0');
}
