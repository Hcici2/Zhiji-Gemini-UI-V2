<script setup lang="ts">
import { useId } from 'vue'
const id = useId()
</script>

<template>
  <svg viewBox="0 0 740 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient :id="id+'sky'" x2="0" y2="1">
        <stop stop-color="#add6c7"/><stop offset=".57" stop-color="#f2f4db"/><stop offset="1" stop-color="#bee3d3"/>
      </linearGradient>
      <linearGradient :id="id+'mist'" x2="0" y2="1">
        <stop stop-color="#529682"/><stop offset="1" stop-color="#b2dbbf"/>
      </linearGradient>
      <linearGradient :id="id+'lake'" x2="0" y2="1">
        <stop stop-color="#d5e9cd"/><stop offset="1" stop-color="#77b69f"/>
      </linearGradient>
      <path :id="id+'fir'" d="M0 0 -6 18 -3 16 -10 29 -5 26 -13 41 -6 38 -16 54 -2 50 -2 60 2 60 2 50 15 54 6 38 12 41 5 26 10 29 3 16 6 18Z"/>
    </defs>
    <path :fill="'url(#'+id+'sky)'" d="M0 0h740v300H0z"/>
    <circle cx="453" cy="83" r="42" fill="#fffce2" opacity=".92"/>
    <path fill="#abd2b6" d="M0 102 60 98 133 119 210 90 232 95 308 62 328 74 334 73 395 110 460 133 541 99 566 93 601 79 664 113 740 82V210H0Z"/>
    <path :fill="'url(#'+id+'mist)'" d="M0 86 54 65 113 108 165 114 241 146 284 139 350 111 370 122 383 121 445 155 518 131 552 132 622 100 740 86V211H0Z"/>
    <path fill="#518f77" d="M740 84Q694 94 641 130T495 169L399 196H740Z"/>
    <path fill="#427e69" d="M0 65Q68 83 130 134T267 171L399 199H0Z"/>
    <path :fill="'url(#'+id+'lake)'" d="M0 194H740V300H0z"/>
    <path d="M434 201h39m-59 6h76m-68 7h41m-9 8h35m-91 13h51m-30 15h54m-68 22h27" stroke="#fffce2" stroke-width="3" stroke-linecap="round" opacity=".72"/>
    <path d="M0 156Q130 161 226 196L321 211Q195 209 125 221T0 239ZM740 143Q670 171 568 199L489 205Q609 215 740 239Z" fill="#2a6454"/>
    <g fill="#2a6454">
      <use v-for="i in 40" :key="i" :href="'#'+id+'fir'" :transform="'translate('+(i*7)+','+(119+i*1.7)+') scale('+(0.85-i*.016+.11*Math.sin(i*13))+')'"/>
      <use v-for="i in 32" :key="'r'+i" :href="'#'+id+'fir'" :transform="'translate('+(740-i*7)+','+(99+i*3.05)+') scale('+(1-i*.025+.12*Math.cos(i*8))+')'"/>
    </g>
    <path fill="#16493c" d="M0 196Q87 208 132 236T290 283L385 300H0ZM740 186Q685 206 590 257L493 300H740Z"/>
    <g fill="#16493c">
      <use v-for="i in 18" :key="i" :href="'#'+id+'fir'" :transform="'translate('+(i*11)+','+(30+i*12.4+26*Math.sin(i*8))+') scale('+(3.7-i*.15)+')'"/>
      <use v-for="i in 16" :key="'r'+i" :href="'#'+id+'fir'" :transform="'translate('+(740-i*12)+','+(50+i*12+25*Math.cos(i*5))+') scale('+(3.1-i*.13)+')'"/>
    </g>
    <g stroke="#35604e" stroke-width="2.6" stroke-linecap="round" fill="none">
      <path d="M333 49q10-1 15 7 4-8 14-9M365 63q6 0 10 5 4-6 9-6M382 39q6 0 9 5 4-7 11-7"/>
    </g>
    <path d="M353 237h53l-11 7h-32z" fill="#295d52"/>
    <path d="M379 234v-37l-20 37zM383 211l14 23h-14z" fill="#fffbe8"/>
  </svg>
</template>
