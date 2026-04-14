import './polyfills.server.mjs';
import{a as d}from"./chunk-EHC4VTRM.mjs";import{a as l}from"./chunk-AJBY5M5H.mjs";import{a as u,c as h}from"./chunk-BXA4GRJO.mjs";import{B as i,O as c,ka as m,pa as n,w as p}from"./chunk-IWAIEPJG.mjs";var G=(()=>{class s{constructor(r,t){this.http=r,this.authCookieService=t,this.graphqlEndpoint=l.GraphApi+"/graphql"}sendGraphQLRequest(r,t={}){let e=new u({"Content-Type":"application/json"}),a=this.authCookieService.getToken();return a&&(e=e.set("Authorization",`Bearer ${a}`)),this.http.post(this.graphqlEndpoint,{query:r,variables:t},{headers:e}).pipe(i(o=>{if(o.errors)throw console.error("GraphQL Errors:",o.errors),new Error(o.errors[0].message||"GraphQL error occurred");return o.data}),c(o=>(console.error("HTTP Error sending GraphQL request:",o),p(()=>new Error("Failed to send GraphQL request")))))}saveData(r,t){let e=`
      mutation SaveTrackData($input: FormDataInput!) {
        saveTrackData(input: $input) {
          message
        }
      }
    `,a={input:{formData:r,imgParam:t}};return this.sendGraphQLRequest(e,a).pipe(i(o=>o.saveTrackData.message))}getTrackData(r){let t=`
      query GetTrackData($imgParam: String!) {
        getTrackData(imgParam: $imgParam) {
          value_data
          timestamp
        }
      }
    `,e={imgParam:r};return this.sendGraphQLRequest(t,e).pipe(i(a=>a.getTrackData))}getAllTrackedPosters(){return this.sendGraphQLRequest(`
      query GetAllTrackedPosters {
        getAllTrackedPosters {
          img_id
          total_downloads
          latest_download
        }
      }
    `).pipe(i(t=>t.getAllTrackedPosters))}deleteTrackData(r){let t=`
      mutation DeleteTrackData($imgParam: String!) {
        deleteTrackData(imgParam: $imgParam) {
          message
        }
      }
    `,e={imgParam:r};return this.sendGraphQLRequest(t,e).pipe(i(a=>a.deleteTrackData.message))}static{this.\u0275fac=function(t){return new(t||s)(n(h),n(d))}}static{this.\u0275prov=m({token:s,factory:s.\u0275fac,providedIn:"root"})}}return s})();export{G as a};
