import './polyfills.server.mjs';
import{a as n}from"./chunk-AJBY5M5H.mjs";import{c as a}from"./chunk-MOIB3QF2.mjs";import{ka as r,pa as s}from"./chunk-JKKGY7PL.mjs";var D=`
  mutation CreateDistricts($districts: [DistrictInput]!) {
    createDistricts(districts: $districts) {
      name
      gu_name
    }
  }
`,o=`
  mutation CreateDistrict($name: String!, $gu_name: String!, $is_deleted: Boolean!) {
    createDistrict(name: $name, gu_name: $gu_name, is_deleted: $is_deleted) {
      id
      name
      gu_name
    }
  }
`,T=`
  mutation UpdateDistricts($districts: [UpdateDistrictInput]!) {
    updateDistricts(districts: $districts) {
      id
    }
  }
`,p=`
  mutation UpdateDistrict($id: ID!, $name: String, $gu_name: String, $is_deleted: Boolean) {
    updateDistrict(id: $id, name: $name, gu_name: $gu_name, is_deleted: $is_deleted) {
      id
      name
      gu_name
    }
  }
`,c=`
  mutation Mutation($ids: [ID]!) {
    softDeleteDistricts(ids: $ids) {
      id
      name
      gu_name
      is_deleted
    }
  }
`,d=`
  mutation Mutation($ids: [ID]!) {
    restoreDistricts(ids: $ids) {
      id
      name
      gu_name
    }
  }
`,I=`
  mutation Mutation($ids: [ID]!) {
    hardDeleteDistricts(ids: $ids)
  }
`,u=`
  mutation Mutation($softDeleteDistrictId: ID!) {
    softDeleteDistrict(id: $softDeleteDistrictId) {
      id
      name
      gu_name
    }
  }
`,_=`
  mutation Mutation($restoreDistrictId: ID!) {
    restoreDistrict(id: $restoreDistrictId) {
      id
      name
      gu_name
    }
  }
`,h=`
  mutation HardDeleteDistrict($id: ID!) {
    hardDeleteDistrict(id: $id)
  }
`;var g=`
  query GetDistrictStats($pagination: PaginationInput, $getDeletedDistrictsPagination: PaginationInput) {
    getDistrictStats {
      activeDistrictLength
      deletedDistrictLength
      districtLength
    }
    getDistricts(pagination: $pagination) {
      id
      name
      gu_name
    }
    getDeletedDistricts(pagination: $getDeletedDistrictsPagination) {
      id
      name
      gu_name
    }
  }
`,l=`
  query GetDistricts($pagination: PaginationInput) {
    getDistricts(pagination: $pagination) {
      id
      name
      gu_name
    }
  }
`,E=`
  query GetDeletedDistricts($pagination: PaginationInput) {
    getDeletedDistricts(pagination: $pagination) {
      id
      name
      gu_name
    }
  }
`,m=`
  query GetDistrictById($id: ID!) {
    getDistrictById(id: $id) {
      id
      name
      gu_name
    }
  }
`,S=`
  query GetDeletedDistrictById($id: ID!) {
    getDeletedDistrictById(id: $id) {
      id
      name
      gu_name
    }
  }
`;var f=(()=>{class e{constructor(t){this.http=t,this.graphUrl=n.GraphApi+"/graphql"}getDistrictStatsAndData(t,i){return this.http.post(this.graphUrl,{query:g,variables:{pagination:t,getDeletedDistrictsPagination:i}})}getDistricts(t){let i={pagination:t};return this.http.post(this.graphUrl,{query:l,variables:i})}getDeletedDistricts(t){let i={pagination:t};return this.http.post(this.graphUrl,{query:E,variables:i})}createDistricts(t){return this.http.post(this.graphUrl,{query:D,variables:{districts:t}})}updateDistricts(t){return this.http.post(this.graphUrl,{query:T,variables:{districts:t}})}softDeleteDistricts(t){return this.http.post(this.graphUrl,{query:c,variables:{ids:t}})}restoreDistricts(t){return this.http.post(this.graphUrl,{query:d,variables:{ids:t}})}hardDeleteDistricts(t){return this.http.post(this.graphUrl,{query:I,variables:{ids:t}})}softDeleteDistrict(t){return this.http.post(this.graphUrl,{query:u,variables:{softDeleteDistrictId:t}})}restoreDistrict(t){return this.http.post(this.graphUrl,{query:_,variables:{restoreDistrictId:t}})}getDistrictById(t){return this.http.post(this.graphUrl,{query:m,variables:{id:t}})}getDeletedDistrictById(t){return this.http.post(this.graphUrl,{query:S,variables:{id:t}})}createDistrict(t){let{name:i,gu_name:R}=t;return this.http.post(this.graphUrl,{query:o,variables:{name:i,gu_name:R}})}updateDistrict(t){return this.http.post(this.graphUrl,{query:p,variables:t})}hardDeleteDistrict(t){return this.http.post(this.graphUrl,{query:h,variables:{id:t}})}static{this.\u0275fac=function(i){return new(i||e)(s(a))}}static{this.\u0275prov=r({token:e,factory:e.\u0275fac,providedIn:"root"})}}return e})();export{f as a};
