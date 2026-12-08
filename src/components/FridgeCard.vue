<script setup>
defineProps({membership:{type:Object,required:true},summary:{type:Object,default:()=>({})},selected:{type:Boolean,default:false}})
defineEmits(['select'])
</script>

<template>
  <article class="panel fridge-choice-card">
    <div class="fridge-choice-icon">⌂</div>
    <div class="fridge-choice-main">
      <span class="eyebrow">{{membership.role==='owner'?'OWNER':'MEMBER'}}</span>
      <h2>{{membership.fridgeName||'함께하는 냉장고'}}</h2>
      <div class="fridge-choice-meta">
        <span>{{membership.role==='owner'?'주인':'구성원'}}</span>
        <span v-if="summary.soonCount!==undefined">임박 {{summary.soonCount}}개</span>
        <span v-if="summary.pendingJoinCount">가입 대기 {{summary.pendingJoinCount}}건</span>
      </div>
    </div>
    <button class="button" :class="selected?'ghost':'primary'" @click="$emit('select',membership)">
      {{selected?'현재 냉장고':'열기'}} <span>→</span>
    </button>
  </article>
</template>
