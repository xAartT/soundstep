import { createApp } from 'vue'
import App from './App.vue'
import { themeCssVars } from './core/theme'
import './style.css'

for (const [name, value] of Object.entries(themeCssVars())) {
  document.documentElement.style.setProperty(name, value)
}

createApp(App).mount('#app')
