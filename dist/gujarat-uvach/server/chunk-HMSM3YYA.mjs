import './polyfills.server.mjs';
import{m as r,o as e}from"./chunk-2325MUPR.mjs";import{B as t,ka as l,pa as o}from"./chunk-JKKGY7PL.mjs";var m=e`
  query getPoliticalParties {
    getPoliticalParties {
      id
      name
      symbol_url
      basic_info
      is_active
    }
  }
`,s=e`
  mutation createPoliticalParty($name: String!, $symbol_url: String, $basic_info: String, $is_active: Boolean) {
    createPoliticalParty(name: $name, symbol_url: $symbol_url, basic_info: $basic_info, is_active: $is_active) {
      id
      name
      symbol_url
      basic_info
      is_active
    }
  }
`,c=e`
  mutation updatePoliticalParty($id: ID!, $name: String, $symbol_url: String, $basic_info: String, $is_active: Boolean) {
    updatePoliticalParty(id: $id, name: $name, symbol_url: $symbol_url, basic_info: $basic_info, is_active: $is_active) {
      id
      name
      symbol_url
      basic_info
      is_active
    }
  }
`,u=e`
  mutation deletePoliticalParty($id: ID!) {
    deletePoliticalParty(id: $id)
  }
`,p=e`
  query getCandidates($organization_id: ID) {
    getCandidates(organization_id: $organization_id) {
      id
      full_name
      electoral_roll_name
      mobile_number
      party_id
      seat_name
      organization_id
      img_front
      img_left
      img_right
      is_active
      evm_index
      political_party {
        id
        name
      }
      organization {
        id
        name
        type
      }
    }
  }
`,$=e`
  query getCandidate($id: ID!) {
    getCandidate(id: $id) {
      id
      full_name
      electoral_roll_name
      mobile_number
      seat_name
      img_front
      img_left
      img_right
      is_active
      evm_index
      political_party { id name symbol_url }
      organization { id name type }
    }
  }
`,g=e`
  mutation uploadCandidateImage($candidate_id: ID!, $angle: String!, $image: Upload!) {
    uploadCandidateImage(candidate_id: $candidate_id, angle: $angle, image: $image) {
      id
      img_front
      img_left
      img_right
    }
  }
`,y=e`
  mutation createCandidate(
    $full_name: String!
    $electoral_roll_name: String
    $mobile_number: String!
    $party_id: ID
    $seat_name: String
    $organization_id: ID
    $is_active: Boolean
    $evm_index: Int
  ) {
    createCandidate(
      full_name: $full_name
      electoral_roll_name: $electoral_roll_name
      mobile_number: $mobile_number
      party_id: $party_id
      seat_name: $seat_name
      organization_id: $organization_id
      is_active: $is_active
      evm_index: $evm_index
    ) {
      id
      full_name
    }
  }
`,b=e`
  mutation updateCandidate(
    $id: ID!
    $full_name: String
    $electoral_roll_name: String
    $mobile_number: String
    $party_id: ID
    $seat_name: String
    $organization_id: ID
    $is_active: Boolean
    $evm_index: Int
  ) {
    updateCandidate(
      id: $id
      full_name: $full_name
      electoral_roll_name: $electoral_roll_name
      mobile_number: $mobile_number
      party_id: $party_id
      seat_name: $seat_name
      organization_id: $organization_id
      is_active: $is_active
      evm_index: $evm_index
    ) {
      id
      full_name
    }
  }
`,f=e`
  mutation deleteCandidate($id: ID!) {
    deleteCandidate(id: $id)
  }
`,D=(()=>{class n{constructor(a){this.apollo=a}getParties(){return this.apollo.query({query:m,fetchPolicy:"network-only"}).pipe(t(a=>a.data.getPoliticalParties))}createParty(a){return this.apollo.mutate({mutation:s,variables:a}).pipe(t(i=>i.data.createPoliticalParty))}updateParty(a){return this.apollo.mutate({mutation:c,variables:a}).pipe(t(i=>i.data.updatePoliticalParty))}deleteParty(a){return this.apollo.mutate({mutation:u,variables:{id:a}}).pipe(t(i=>i.data.deletePoliticalParty))}getCandidates(a){return this.apollo.query({query:p,variables:{organization_id:a},fetchPolicy:"network-only"}).pipe(t(i=>i.data.getCandidates))}getCandidateById(a){return this.apollo.query({query:$,variables:{id:a},fetchPolicy:"network-only"}).pipe(t(i=>i.data.getCandidate))}createCandidate(a){return this.apollo.mutate({mutation:y,variables:a}).pipe(t(i=>i.data.createCandidate))}updateCandidate(a){return this.apollo.mutate({mutation:b,variables:a}).pipe(t(i=>i.data.updateCandidate))}deleteCandidate(a){return this.apollo.mutate({mutation:f,variables:{id:a}}).pipe(t(i=>i.data.deleteCandidate))}uploadCandidateImage(a,i,d){return this.apollo.mutate({mutation:g,variables:{candidate_id:a,angle:i,image:d},context:{useMultipart:!0}}).pipe(t(_=>_.data.uploadCandidateImage))}static{this.\u0275fac=function(i){return new(i||n)(o(r))}}static{this.\u0275prov=l({token:n,factory:n.\u0275fac,providedIn:"root"})}}return n})();export{D as a};
