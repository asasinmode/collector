export default defineNuxtPlugin((nuxtApp) => {
	setPwaBaseUrl(useRuntimeConfig().app.baseURL);
	nuxtApp.hook('app:mounted', () => {
		initPwa();
	});
});
