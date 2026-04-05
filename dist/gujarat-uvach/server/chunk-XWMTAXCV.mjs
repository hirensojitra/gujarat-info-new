import './polyfills.server.mjs';
import{m as s,o as a}from"./chunk-2325MUPR.mjs";import{ka as i,pa as o}from"./chunk-JKKGY7PL.mjs";var n=a`
  query GetDistricts {
    getDistricts {
      id
      name
      gu_name
      is_deleted
    }
  }
`,r=a`
  query GetTalukasByDistrictId($district_id: ID!) {
    getTalukasByDistrictId(district_id: $district_id) {
      id
      name
      gu_name
    }
  }
`,u=a`
  query GetVillagesByTalukaId($talukaId: ID!, $pagination: PaginationInput) {
    getVillagesByTalukaId(taluka_id: $talukaId, pagination: $pagination) {
      id
      name
      gu_name
    }
  }
`,g=a`
  query GetDeletedVillagesByTalukaId($talukaId: ID!, $pagination: PaginationInput) {
    getDeletedVillagesByTalukaId(taluka_id: $talukaId, pagination: $pagination) {
      id
      name
      gu_name
    }
  }
`,d=a`
  query GetVillageStatsByTaluka(
    $talukaId: ID
    $activePagination: PaginationInput
    $deletedPagination: PaginationInput
  ) {
    getVillageStatsByTaluka(
      taluka_id: $talukaId
      activePagination: $activePagination
      deletedPagination: $deletedPagination
    ) {
      talukas { name gu_name id }
      selectedDistrictId
      selectedTalukaId
      activeVillagesByTalukaId { name gu_name id }
      deletedVillagesByTalukaId { name gu_name id }
      totalVillagesByTalukaId
      totalActiveVillagesByTalukaId
      totalDeletedVillagesByTalukaId
    }
  }
`;var I=a`
  mutation CreateVillages($villages: [VillageInput]!) {
    createVillages(villages: $villages) {
      id
    }
  }
`,T=a`
  mutation UpdateVillages($villages: [UpdateVillageInput]!) {
    updateVillages(villages: $villages) {
      id
    }
  }
`,_=a`
  mutation SoftDeleteVillage($id: ID!) {
    softDeleteVillage(id: $id) {
      id
    }
  }
`,E=a`
  mutation SoftDeleteVillages($ids: [ID]!) {
    softDeleteVillages(ids: $ids) {
      id
    }
  }
`,c=a`
  mutation RestoreVillage($id: ID!) {
    restoreVillage(id: $id) {
      id
    }
  }
`,V=a`
  mutation RestoreVillages($ids: [ID]!) {
    restoreVillages(ids: $ids) {
      id
    }
  }
`;var $=(()=>{class l{constructor(t){this.apollo=t}getAllDistricts(){return this.apollo.watchQuery({query:n}).valueChanges}getAllTalukas(t){return this.apollo.watchQuery({query:r,variables:{district_id:t}}).valueChanges}getVillageStatsByTaluka(t,e,p){return this.apollo.watchQuery({query:d,variables:{talukaId:t,activePagination:e,deletedPagination:p},fetchPolicy:"network-only"}).valueChanges}getVillagesByTalukaId(t,e){return this.apollo.watchQuery({query:u,variables:{talukaId:t,pagination:e},fetchPolicy:"network-only"}).valueChanges}getDeletedVillagesByTalukaId(t,e){return this.apollo.watchQuery({query:g,variables:{talukaId:t,pagination:e},fetchPolicy:"network-only"}).valueChanges}createVillages(t){return console.log(t),this.apollo.mutate({mutation:I,variables:{villages:t}})}updateVillages(t){return console.log(t),this.apollo.mutate({mutation:T,variables:{villages:t}})}softDeleteVillage(t){return this.apollo.mutate({mutation:_,variables:{id:t}})}softDeleteVillages(t){return this.apollo.mutate({mutation:E,variables:{ids:t}})}restoreVillage(t){return this.apollo.mutate({mutation:c,variables:{id:t}})}restoreVillages(t){return this.apollo.mutate({mutation:V,variables:{ids:t}})}static{this.\u0275fac=function(e){return new(e||l)(o(s))}}static{this.\u0275prov=i({token:l,factory:l.\u0275fac,providedIn:"root"})}}return l})();export{$ as a};
