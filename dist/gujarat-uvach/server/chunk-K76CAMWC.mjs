import './polyfills.server.mjs';
import{m as r,o as e}from"./chunk-2325MUPR.mjs";import{B as i,ka as l,pa as o}from"./chunk-JKKGY7PL.mjs";var m=e`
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
`,g=e`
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
      political_party { id name symbol_url }
      organization { id name type }
    }
  }
`,$=e`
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
  ) {
    createCandidate(
      full_name: $full_name
      electoral_roll_name: $electoral_roll_name
      mobile_number: $mobile_number
      party_id: $party_id
      seat_name: $seat_name
      organization_id: $organization_id
      is_active: $is_active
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
    ) {
      id
      full_name
    }
  }
`,f=e`
  mutation deleteCandidate($id: ID!) {
    deleteCandidate(id: $id)
  }
`,I=(()=>{class n{constructor(a){this.apollo=a}getParties(){return this.apollo.query({query:m,fetchPolicy:"network-only"}).pipe(i(a=>a.data.getPoliticalParties))}createParty(a){return this.apollo.mutate({mutation:s,variables:a}).pipe(i(t=>t.data.createPoliticalParty))}updateParty(a){return this.apollo.mutate({mutation:c,variables:a}).pipe(i(t=>t.data.updatePoliticalParty))}deleteParty(a){return this.apollo.mutate({mutation:u,variables:{id:a}}).pipe(i(t=>t.data.deletePoliticalParty))}getCandidates(a){return this.apollo.query({query:p,variables:{organization_id:a},fetchPolicy:"network-only"}).pipe(i(t=>t.data.getCandidates))}getCandidateById(a){return this.apollo.query({query:g,variables:{id:a},fetchPolicy:"network-only"}).pipe(i(t=>t.data.getCandidate))}createCandidate(a){return this.apollo.mutate({mutation:y,variables:a}).pipe(i(t=>t.data.createCandidate))}updateCandidate(a){return this.apollo.mutate({mutation:b,variables:a}).pipe(i(t=>t.data.updateCandidate))}deleteCandidate(a){return this.apollo.mutate({mutation:f,variables:{id:a}}).pipe(i(t=>t.data.deleteCandidate))}uploadCandidateImage(a,t,d){return this.apollo.mutate({mutation:$,variables:{candidate_id:a,angle:t,image:d},context:{useMultipart:!0}}).pipe(i(_=>_.data.uploadCandidateImage))}static{this.\u0275fac=function(t){return new(t||n)(o(r))}}static{this.\u0275prov=l({token:n,factory:n.\u0275fac,providedIn:"root"})}}return n})();export{I as a};
