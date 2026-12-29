<template>
  <i class="coin-icon" aria-hidden="true"></i>
</template>

<style scoped>
.coin-icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  width: 1em;
  height: 1em;
  color: #673800;
  background: linear-gradient(#fff48b, #ffc043 65%, #f49213);
  border: 0.065em solid #ffe378;
  border-radius: 50%;
  box-shadow: 0 0.07em #ab6211;
  font-size: var(--coin-size, 18px);
  font-style: normal;
  font-weight: 950;
  line-height: 1;
}
.coin-icon::before {
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: 82%;
  height: 82%;
  border: max(1px, 0.075em) solid #d98a24;
  border-radius: 50%;
  font-size: 0.55em;
  text-shadow: 0 0.05em #fff48b;
  content: '$';
}
</style>
