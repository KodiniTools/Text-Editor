import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { loadGlobalNav } from './utils/globalNav'
import './style.css'
import './styles/kodini-layout.css'
import './styles/kodini-header.css'
import './styles/kodini-document.css'
import './styles/kodini-buttons-gold.css'

createApp(App).use(createPinia()).use(router).mount('#app')

// Globale Navigation nachladen, falls SSI sie nicht eingesetzt hat (Dev-Server,
// Installation ohne SSI). Bewusst nach dem Mount und ohne await -- die App startet
// unabhaengig davon.
void loadGlobalNav()
