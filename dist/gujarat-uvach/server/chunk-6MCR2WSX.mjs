import './polyfills.server.mjs';
import{m as p,o as i}from"./chunk-RAMGCUWG.mjs";import{B as r,ka as l,pa as u}from"./chunk-IWAIEPJG.mjs";var C=i`
  query getCities($pagination: PaginationInput, $is_metro: Boolean) {
    getCities(pagination: $pagination, is_metro: $is_metro) {
      id
      name
      gu_name
      is_metro
      is_deleted
    }
  }
`,_=i`
  query getDeletedCities($pagination: PaginationInput) {
    getDeletedCities(pagination: $pagination) {
      id
      name
      gu_name
      is_metro
      is_deleted
    }
  }
`,d=i`
  query getCityStats {
    getCityStats {
      totalCities
      activeCities
      deletedCities
      totalMetro
      totalRegular
    }
  }
`,g=i`
  mutation createCity($name: String!, $gu_name: String!, $is_metro: Boolean!) {
    createCity(name: $name, gu_name: $gu_name, is_metro: $is_metro) {
      id
      name
      gu_name
      is_metro
      is_deleted
    }
  }
`,c=i`
  mutation updateCity($id: ID!, $name: String, $gu_name: String, $is_metro: Boolean) {
    updateCity(id: $id, name: $name, gu_name: $gu_name, is_metro: $is_metro) {
      id
      name
      gu_name
      is_metro
      is_deleted
    }
  }
`,T=i`
  mutation softDeleteCity($id: ID!) {
    softDeleteCity(id: $id) {
      id
    }
  }
`,y=i`
  mutation restoreCity($id: ID!) {
    restoreCity(id: $id) {
      id
    }
  }
`;var v=(()=>{class n{constructor(t){this.apollo=t}getCities(t,e,a="created_at",o="DESC",s="",m){return this.apollo.watchQuery({query:C,variables:{pagination:{page:t,limit:e,sortBy:a,sortOrder:o,search:s},is_metro:m},fetchPolicy:"network-only"}).valueChanges.pipe(r(E=>E.data.getCities))}getDeletedCities(t,e,a="created_at",o="DESC",s=""){return this.apollo.watchQuery({query:_,variables:{pagination:{page:t,limit:e,sortBy:a,sortOrder:o,search:s}},fetchPolicy:"network-only"}).valueChanges.pipe(r(m=>m.data.getDeletedCities))}getCityStats(){return this.apollo.watchQuery({query:d,fetchPolicy:"network-only"}).valueChanges.pipe(r(t=>t.data.getCityStats))}createCity(t,e,a){return this.apollo.mutate({mutation:g,variables:{name:t,gu_name:e,is_metro:a}}).pipe(r(o=>o.data.createCity))}updateCity(t,e,a,o){return this.apollo.mutate({mutation:c,variables:{id:t,name:e,gu_name:a,is_metro:o}}).pipe(r(s=>s.data.updateCity))}softDeleteCity(t){return this.apollo.mutate({mutation:T,variables:{id:t}})}restoreCity(t){return this.apollo.mutate({mutation:y,variables:{id:t}})}static{this.\u0275fac=function(e){return new(e||n)(u(p))}}static{this.\u0275prov=l({token:n,factory:n.\u0275fac,providedIn:"root"})}}return n})();export{v as a};
