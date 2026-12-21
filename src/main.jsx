import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { firmayiBul, girisAdresi } from './firmalar'
import { OturumSaglayici } from './lib/oturum'
import App from './App'
import FirmaGirisi from './sayfalar/FirmaGirisi'
import { Logo } from './ui/Kabuk'

const { firma, demo, secim } = firmayiBul()
const kok = createRoot(document.getElementById('root'))

kok.render(
  <StrictMode>
    {firma ? (
      <OturumSaglayici firma={firma} demo={demo}>
        <App />
      </OturumSaglayici>
    ) : secim ? (
      <FirmaGirisi />
    ) : (
      <div className="grid min-h-dvh place-items-center px-6 text-center">
        <div>
          <Logo />
          <p className="mt-6 text-[15px]">Bu adreste tanımlı bir firma yok.</p>
          <p className="mt-1 text-[13.5px] text-soluk">Firmanızın adresini kontrol edin: firmaniz.example.com</p>
          <a href={girisAdresi()} className="mt-5 inline-block text-[13.5px] font-medium underline underline-offset-4">Firma adıyla girin</a>
        </div>
      </div>
    )}
  </StrictMode>,
)
