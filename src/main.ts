import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { router } from './router'
import App from './App.vue'
import { useToastStore } from './stores/toast'
import { watchForUpdates } from './lib/appUpdate'
import './style.css'
import './styles/theme.css'
import './styles/form.css'
import './styles/layout.css'
import './styles/fonts.css'

const pinia = createPinia()
const app = createApp(App).use(pinia).use(router)

app.mount('#app')

watchForUpdates(() => useToastStore().add({ message: "L'appli est à jour.", type: 'success' }))
