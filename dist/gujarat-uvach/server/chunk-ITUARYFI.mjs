import './polyfills.server.mjs';
import{m as o,o as a}from"./chunk-2325MUPR.mjs";import{ka as l,pa as r}from"./chunk-JKKGY7PL.mjs";var u=a`
  mutation CreateTalukas($talukas: [TalukaInput]!) {
    createTalukas(talukas: $talukas) {
      id
      name
      gu_name
      district_id
    }
  }
`,n=a`
  mutation UpdateTalukas($talukas: [UpdateTalukaInput]!) {
    updateTalukas(talukas: $talukas) {
      id
      name
      gu_name
      district_id
    }
  }
`,T=a`
  mutation SoftDeleteTaluka($id: ID!) {
    softDeleteTaluka(id: $id) {
      id
      name
    }
  }
`,d=a`
  mutation SoftDeleteTalukas($ids: [ID]!) {
    softDeleteTalukas(ids: $ids) {
      id
      name
    }
  }
`,c=a`
  mutation RestoreTaluka($id: ID!) {
    restoreTaluka(id: $id) {
      id
      name
    }
  }
`,m=a`
  mutation RestoreTalukas($ids: [ID]!) {
    restoreTalukas(ids: $ids) {
      id
      name
    }
  }
`;var _=a`
  query GetSelectedDistrictId {
    getSelectedDistrictId
  }
`,A=a`
  query GetDistricts {
    getDistricts {
      id
      name
      gu_name
    }
  }
`,D=a`
  query GetTalukaStatsByDistrict(
    $district_id: ID
    $activePagination: PaginationInput
    $deletedPagination: PaginationInput
  ) {
    getTalukaStatsByDistrict(
      district_id: $district_id
      activePagination: $activePagination
      deletedPagination: $deletedPagination
    ) {
      selectedId
      totalActiveTalukasByDistrictId
      totalDeletedTalukasByDistrictId
      totalTalukasByDistrictId
      districts {
        id
        name
        gu_name
      }
      activeTalukasByDistrictId {
        id
        name
        gu_name
      }
      deletedTalukasByDistrictId {
        id
        name
        gu_name
      }
    }
  }
`,p=a`
  query GetTalukas($district_id: ID!, $page: Int!, $limit: Int!) {
    getTalukas(
      district_id: $district_id
      pagination: { page: $page, limit: $limit }
    ) {
      id
      name
      gu_name
      district_id
    }
  }
`,E=a`
  query GetDeletedTalukas($page: Int!, $limit: Int!) {
    getDeletedTalukas(pagination: { page: $page, limit: $limit }) {
      id
      name
      gu_name
      district_id
    }
  }
`;var U=(()=>{class i{constructor(t){this.apollo=t}getSelectedDistrictId(){return this.apollo.watchQuery({query:_}).valueChanges}getAllDistricts(){return this.apollo.watchQuery({query:A}).valueChanges}getTalukaStatsAndData(t,e,s){return this.apollo.watchQuery({query:D,variables:{district_id:t,activePagination:e,deletedPagination:s},fetchPolicy:"network-only"}).valueChanges}getTalukas(t,e,s){return this.apollo.watchQuery({query:p,variables:{district_id:t,page:e,limit:s},fetchPolicy:"network-only"}).valueChanges}getDeletedTalukas(t,e){return this.apollo.watchQuery({query:E,variables:{page:t,limit:e},fetchPolicy:"network-only"}).valueChanges}createTalukas(t){return this.apollo.mutate({mutation:u,variables:{talukas:t}})}updateTalukas(t){return console.log({talukas:t}),this.apollo.mutate({mutation:n,variables:{talukas:t}})}softDeleteTaluka(t){return this.apollo.mutate({mutation:T,variables:{id:t}})}softDeleteTalukas(t){return this.apollo.mutate({mutation:d,variables:{ids:t}})}restoreTaluka(t){return this.apollo.mutate({mutation:c,variables:{id:t}})}restoreTalukas(t){return this.apollo.mutate({mutation:m,variables:{ids:t}})}static{this.\u0275fac=function(e){return new(e||i)(r(o))}}static{this.\u0275prov=l({token:i,factory:i.\u0275fac,providedIn:"root"})}}return i})();export{U as a};
