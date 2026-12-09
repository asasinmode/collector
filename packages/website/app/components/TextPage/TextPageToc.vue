<script setup vapor lang="ts">
const STORAGE_KEY = 'lolcalc-toc-expanded';

const headingId = useId();
const listId = useId();
const isExpanded = useState('tocExpanded', () => true);

onMounted(() => {
	isExpanded.value = localStorage.getItem(STORAGE_KEY) !== 'false';
});

function toggle() {
	isExpanded.value = !isExpanded.value;
	localStorage.setItem(STORAGE_KEY, isExpanded.value.toString());
}
</script>

<template>
	<nav :aria-labelledby="headingId">
		<h2 :id="headingId">contents</h2>
		<button type="button" :aria-expanded="isExpanded" :aria-controls="listId" @click="toggle">
			[<span>{{ isExpanded ? 'hide' : 'show' }}</span
			><span> contents</span>]
		</button>
		<ul :id="listId" :hidden="!isExpanded">
			<slot />
		</ul>
	</nav>
</template>
